param(
    [Parameter(Mandatory = $true)]
    [string]$AppPath,

    [Parameter(Mandatory = $true)]
    [string]$OutputPath
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.IO.Compression.FileSystem

function Read-ZipEntryText {
    param([System.IO.Compression.ZipArchiveEntry]$Entry)

    $stream = $Entry.Open()
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8, $true)
    try {
        return $reader.ReadToEnd()
    }
    finally {
        $reader.Dispose()
        $stream.Dispose()
    }
}

function Get-NodeText {
    param(
        [System.Xml.XmlNode]$Node,
        [string]$XPath
    )

    $valueNode = $Node.SelectSingleNode($XPath)
    if ($null -eq $valueNode) {
        return ''
    }
    return $valueNode.InnerText
}

function Get-AttributeValue {
    param(
        [System.Xml.XmlNode]$Node,
        [string]$Name
    )

    if ($null -eq $Node -or $null -eq $Node.Attributes[$Name]) {
        return ''
    }
    return $Node.Attributes[$Name].Value
}

function ConvertFrom-AwsEscapedLabel {
    param([string]$Value)

    if ([string]::IsNullOrWhiteSpace($Value)) {
        return ''
    }

    $unicodeDecoded = [regex]::Replace(
        $Value,
        '%u([0-9a-fA-F]{4})',
        { param($match) [char][Convert]::ToInt32($match.Groups[1].Value, 16) }
    )

    try {
        return [Uri]::UnescapeDataString($unicodeDecoded.Replace('+', ' '))
    }
    catch {
        return $unicodeDecoded
    }
}

function Get-UrlParameter {
    param(
        [string]$Url,
        [string]$Name
    )

    if ([string]::IsNullOrWhiteSpace($Url)) {
        return ''
    }

    $match = [regex]::Match($Url, '(?:\?|&)' + [regex]::Escape($Name) + '=([^&]*)')
    if (-not $match.Success) {
        return ''
    }
    return ConvertFrom-AwsEscapedLabel $match.Groups[1].Value
}

function ConvertTo-Boolean {
    param(
        [string]$Value,
        [bool]$Default = $false
    )

    if ([string]::IsNullOrWhiteSpace($Value)) {
        return $Default
    }
    return $Value.ToLowerInvariant() -eq 'true'
}

function Get-UniqueMatches {
    param(
        [string]$Text,
        [string]$Pattern,
        [int]$Limit = 100
    )

    $seen = @{}
    $items = New-Object System.Collections.ArrayList
    foreach ($match in [regex]::Matches($Text, $Pattern)) {
        $value = $match.Groups[1].Value
        if (-not [string]::IsNullOrWhiteSpace($value) -and -not $seen.ContainsKey($value)) {
            $seen[$value] = $true
            [void]$items.Add($value)
            if ($items.Count -ge $Limit) {
                break
            }
        }
    }
    return @($items)
}

$resolvedAppPath = (Resolve-Path -LiteralPath $AppPath).Path
$outputDirectory = Split-Path -Parent $OutputPath
if (-not (Test-Path -LiteralPath $outputDirectory)) {
    [void](New-Item -ItemType Directory -Path $outputDirectory)
}

$archive = [System.IO.Compression.ZipFile]::OpenRead($resolvedAppPath)
try {
    $entryByName = @{}
    foreach ($entry in $archive.Entries) {
        $entryByName[$entry.FullName] = $entry
    }

    if (-not $entryByName.ContainsKey('manifest.xml')) {
        throw 'The AWSPaaS package does not contain manifest.xml.'
    }

    [xml]$manifest = Read-ZipEntryText $entryByName['manifest.xml']
    $appNode = $manifest.SelectSingleNode("/*[local-name()='app']")
    $systemNode = $appNode.SelectSingleNode("./*[local-name()='deployment']/*[local-name()='system']")

    $navigation = New-Object System.Collections.ArrayList
    foreach ($directoryNode in @($systemNode.SelectNodes("./*[local-name()='directory']"))) {
        $pages = New-Object System.Collections.ArrayList
        foreach ($functionNode in @($directoryNode.SelectNodes("./*[local-name()='function']"))) {
            $url = Get-AttributeValue $functionNode 'url'
            $command = Get-UrlParameter $url 'cmd'
            $targetId = Get-UrlParameter $url 'processGroupId'
            if ([string]::IsNullOrWhiteSpace($targetId)) {
                $targetId = Get-UrlParameter $url 'dashboardId'
            }

            $pageType = 'link'
            if ($command -like '*DASHBOARD*') {
                $pageType = 'dashboard'
            }
            elseif ($command -like '*BPM_WORKLIST*') {
                $pageType = 'workflow'
            }
            elseif ($command -like '*DW_PORTAL*') {
                $pageType = 'dataView'
            }

            [void]$pages.Add([ordered]@{
                id = Get-AttributeValue $functionNode 'id'
                name = ConvertFrom-AwsEscapedLabel (Get-AttributeValue $functionNode 'name')
                type = $pageType
                command = $command
                targetId = $targetId
                order = [int](Get-AttributeValue $functionNode 'orderIndex')
                icon = Get-AttributeValue $functionNode 'icon16'
            })
        }

        [void]$navigation.Add([ordered]@{
            id = Get-AttributeValue $directoryNode 'id'
            name = ConvertFrom-AwsEscapedLabel (Get-AttributeValue $directoryNode 'name')
            order = [int](Get-AttributeValue $directoryNode 'orderIndex')
            icon = Get-AttributeValue $directoryNode 'icon16'
            pages = @($pages | Sort-Object order, name)
        })
    }

    $businessObjects = New-Object System.Collections.ArrayList
    foreach ($entry in @($archive.Entries | Where-Object { $_.FullName -match '^repository/bo/.+\.xml$' } | Sort-Object FullName)) {
        try {
            [xml]$xml = Read-ZipEntryText $entry
            $root = $xml.SelectSingleNode("/*[local-name()='boModel']")
            if ($null -eq $root) { continue }

            $fields = New-Object System.Collections.ArrayList
            foreach ($item in @($root.SelectNodes("./*[local-name()='boItems']/*[local-name()='boItem']"))) {
                if ((Get-NodeText $item "./*[local-name()='deleted']") -eq 'true') { continue }

                $settingText = Get-NodeText $item "./*[local-name()='componentSetting']"
                $placeholder = ''
                $settingLabel = ''
                $dataSourceType = ''
                if (-not [string]::IsNullOrWhiteSpace($settingText)) {
                    try {
                        $setting = $settingText | ConvertFrom-Json
                        if ($null -ne $setting.placeholder) { $placeholder = [string]$setting.placeholder }
                        if ($null -ne $setting.label) { $settingLabel = [string]$setting.label }
                        if ($null -ne $setting.dataSource -and $null -ne $setting.dataSource.type) {
                            $dataSourceType = [string]$setting.dataSource.type
                        }
                    }
                    catch {
                        # Some legacy component settings are not valid JSON. Core field metadata is still usable.
                    }
                }

                [void]$fields.Add([ordered]@{
                    id = Get-NodeText $item "./*[local-name()='id']"
                    name = Get-NodeText $item "./*[local-name()='name']"
                    title = Get-NodeText $item "./*[local-name()='title']"
                    type = Get-NodeText $item "./*[local-name()='columnType']"
                    length = Get-NodeText $item "./*[local-name()='length']"
                    required = -not (ConvertTo-Boolean (Get-NodeText $item "./*[local-name()='nullable']") $true)
                    editable = ConvertTo-Boolean (Get-NodeText $item "./*[local-name()='modify']") $true
                    visible = ConvertTo-Boolean (Get-NodeText $item "./*[local-name()='display']") $true
                    component = Get-NodeText $item "./*[local-name()='componentId']"
                    defaultValue = Get-NodeText $item "./*[local-name()='defaultValue']"
                    placeholder = $placeholder
                    settingLabel = $settingLabel
                    dataSourceType = $dataSourceType
                })
            }

            [void]$businessObjects.Add([ordered]@{
                id = Get-NodeText $root "./*[local-name()='id']"
                name = Get-NodeText $root "./*[local-name()='name']"
                title = Get-NodeText $root "./*[local-name()='title']"
                category = Get-NodeText $root "./*[local-name()='categoryName']"
                collection = ConvertTo-Boolean (Get-NodeText $root "./*[local-name()='collection']")
                entityType = Get-NodeText $root "./*[local-name()='entityType']"
                fields = @($fields)
            })
        }
        catch {
            Write-Warning "Unable to parse business object $($entry.FullName): $($_.Exception.Message)"
        }
    }

    $forms = New-Object System.Collections.ArrayList
    foreach ($entry in @($archive.Entries | Where-Object { $_.FullName -match '^repository/form/.+\.xml$' } | Sort-Object FullName)) {
        try {
            [xml]$xml = Read-ZipEntryText $entry
            $root = $xml.SelectSingleNode("/*[local-name()='formModel']")
            if ($null -eq $root) { continue }

            $items = New-Object System.Collections.ArrayList
            foreach ($item in @($root.SelectNodes("./*[local-name()='formItems']/*[local-name()='formItem']"))) {
                $layout = Get-NodeText $item "./*[local-name()='layout']"
                $mobileLayout = Get-NodeText $item "./*[local-name()='layoutMobile']"
                $templateText = Get-NodeText $item "./*[local-name()='templateFile']"
                $templates = [ordered]@{}
                if (-not [string]::IsNullOrWhiteSpace($templateText)) {
                    try {
                        $templateObject = $templateText | ConvertFrom-Json
                        foreach ($property in $templateObject.PSObject.Properties) {
                            $templates[$property.Name] = [string]$property.Value
                        }
                    }
                    catch {
                        $templates['pc'] = $templateText
                    }
                }

                $fieldNames = @(Get-UniqueMatches ($layout + $mobileLayout) '"fieldName"\s*:\s*"([^"]+)"' 200)
                $sections = @(Get-UniqueMatches ($layout + $mobileLayout) '"title"\s*:\s*"([^"]+)"' 30)

                [void]$items.Add([ordered]@{
                    id = Get-NodeText $item "./*[local-name()='id']"
                    title = Get-NodeText $item "./*[local-name()='title']"
                    grid = ConvertTo-Boolean (Get-NodeText $item "./*[local-name()='grid']")
                    boModelId = Get-NodeText $item "./*[local-name()='boModelId']"
                    parentItemId = Get-NodeText $item "./*[local-name()='parentItemId']"
                    templates = $templates
                    fieldNames = $fieldNames
                    sections = $sections
                })
            }

            [void]$forms.Add([ordered]@{
                id = Get-NodeText $root "./*[local-name()='id']"
                title = Get-NodeText $root "./*[local-name()='title']"
                category = Get-NodeText $root "./*[local-name()='categoryName']"
                items = @($items)
            })
        }
        catch {
            Write-Warning "Unable to parse form $($entry.FullName): $($_.Exception.Message)"
        }
    }

    $dataViews = New-Object System.Collections.ArrayList
    foreach ($entry in @($archive.Entries | Where-Object { $_.FullName -match '^repository/dw/.+\.xml$' } | Sort-Object FullName)) {
        try {
            [xml]$xml = Read-ZipEntryText $entry
            $root = $xml.SelectSingleNode("/*[local-name()='AWSDWModel']")
            if ($null -eq $root) { continue }

            $views = New-Object System.Collections.ArrayList
            foreach ($viewNode in @($root.SelectNodes("./*[local-name()='dataView']"))) {
                $grid = $viewNode.SelectSingleNode("./*[local-name()='datagrid']")
                $columns = New-Object System.Collections.ArrayList
                if ($null -ne $grid) {
                    foreach ($column in @($grid.SelectNodes("./*[local-name()='column']"))) {
                        $field = Get-AttributeValue $column 'field'
                        $hidden = (Get-AttributeValue $column 'ishidden') -eq 'true'
                        $backHidden = (Get-AttributeValue $column 'backHide') -eq 'true'
                        if ($hidden -or $backHidden -or $field -in @('_ID', 'ID', '_ORGID', 'ORGID', '_BINDID', 'BINDID', '_CREATEUSER', 'CREATEUSER', '_UPDATEUSER', 'UPDATEUSER', 'PROCESSDEFID')) {
                            continue
                        }

                        [void]$columns.Add([ordered]@{
                            field = $field
                            label = Get-AttributeValue $column 'label'
                            type = Get-AttributeValue $column 'datatype'
                            component = Get-AttributeValue $column 'boType'
                            width = Get-AttributeValue $column 'width'
                            align = Get-AttributeValue $column 'align'
                            table = Get-AttributeValue $column 'colTable'
                            sortable = (Get-AttributeValue $column 'tableheadsort') -eq 'true'
                            exportable = (Get-AttributeValue $column 'export') -ne 'false'
                        })
                    }
                }

                $buttons = New-Object System.Collections.ArrayList
                foreach ($button in @($viewNode.SelectNodes("./*[local-name()='toolbar']/*[local-name()='button']"))) {
                    if ((Get-AttributeValue $button 'isshow') -eq 'false') { continue }
                    [void]$buttons.Add((Get-AttributeValue $button 'refbuttonid'))
                }

                $dataSource = ''
                $pageSize = 15
                if ($null -ne $grid) {
                    $dataSource = Get-AttributeValue $grid 'datasource'
                    $pageSizeRaw = Get-AttributeValue $grid 'pagesize'
                    if (-not [string]::IsNullOrWhiteSpace($pageSizeRaw)) {
                        $parsedPageSize = 0
                        if ([int]::TryParse($pageSizeRaw, [ref]$parsedPageSize) -and $parsedPageSize -gt 0) {
                            $pageSize = $parsedPageSize
                        }
                    }
                }

                [void]$views.Add([ordered]@{
                    id = Get-AttributeValue $viewNode 'id'
                    name = Get-AttributeValue $viewNode 'label'
                    show = (Get-AttributeValue $viewNode 'show') -ne 'false'
                    sourceTable = ($dataSource -replace '^bo:', '')
                    pageSize = $pageSize
                    searchable = (Get-AttributeValue ($viewNode.SelectSingleNode("./*[local-name()='searcher']")) 'isshow') -ne 'false'
                    columns = @($columns)
                    buttons = @($buttons)
                })
            }

            $titleNode = $root.SelectSingleNode("./*[local-name()='title']")
            [void]$dataViews.Add([ordered]@{
                id = Get-NodeText $root "./*[local-name()='processGroupId']"
                title = Get-AttributeValue $titleNode 'label'
                category = Get-NodeText $root "./*[local-name()='categoryName']"
                views = @($views)
            })
        }
        catch {
            Write-Warning "Unable to parse data view $($entry.FullName): $($_.Exception.Message)"
        }
    }

    $processes = New-Object System.Collections.ArrayList
    foreach ($entry in @($archive.Entries | Where-Object { $_.FullName -match '^repository/process/.+\.bpmn$' } | Sort-Object FullName)) {
        try {
            [xml]$xml = Read-ZipEntryText $entry
            $process = $xml.SelectSingleNode("/*[local-name()='definitions']/*[local-name()='process']")
            if ($null -eq $process) { continue }
            $extension = $process.SelectSingleNode("./*[local-name()='extensionElements']/*[local-name()='extendProcess']")

            $tasks = New-Object System.Collections.ArrayList
            foreach ($task in @($process.SelectNodes(".//*[local-name()='userTask']"))) {
                $taskExtension = $task.SelectSingleNode("./*[local-name()='extensionElements']/*[local-name()='extendUserTask']")
                $formIds = New-Object System.Collections.ArrayList
                if ($null -ne $taskExtension) {
                    foreach ($formSet in @($taskExtension.SelectNodes(".//*[local-name()='formSet']"))) {
                        $formId = Get-AttributeValue $formSet 'formId'
                        if (-not [string]::IsNullOrWhiteSpace($formId) -and -not $formIds.Contains($formId)) {
                            [void]$formIds.Add($formId)
                        }
                    }
                }
                [void]$tasks.Add([ordered]@{
                    id = Get-AttributeValue $task 'id'
                    name = Get-AttributeValue $task 'name'
                    forms = @($formIds)
                })
            }

            [void]$processes.Add([ordered]@{
                id = Get-AttributeValue $process 'id'
                name = Get-AttributeValue $process 'name'
                groupId = Get-AttributeValue $extension 'processGroupId'
                groupName = Get-AttributeValue $extension 'processGroupName'
                category = Get-AttributeValue $extension 'categoryName'
                version = Get-AttributeValue $extension 'processVer'
                mobileStart = (Get-AttributeValue $extension 'isMobileStart') -eq 'true'
                tasks = @($tasks)
            })
        }
        catch {
            Write-Warning "Unable to parse process $($entry.FullName): $($_.Exception.Message)"
        }
    }

    $dashboards = New-Object System.Collections.ArrayList
    foreach ($entry in @($archive.Entries | Where-Object { $_.FullName -match '^repository/dashboard/.+\.xml$' } | Sort-Object FullName)) {
        try {
            [xml]$xml = Read-ZipEntryText $entry
            $root = $xml.SelectSingleNode("/*[local-name()='dashboardModel']")
            if ($null -eq $root) { continue }

            $widgets = New-Object System.Collections.ArrayList
            foreach ($widget in @($root.SelectNodes("./*[local-name()='widgets']/*[local-name()='widget']"))) {
                [void]$widgets.Add([ordered]@{
                    id = Get-AttributeValue $widget 'id'
                    name = Get-AttributeValue $widget 'name'
                    type = Get-AttributeValue $widget 'type'
                    show = (Get-AttributeValue $widget 'show') -ne 'false'
                })
            }

            [void]$dashboards.Add([ordered]@{
                id = Get-NodeText $root "./*[local-name()='dashboardId']"
                name = Get-NodeText $root "./*[local-name()='name']"
                category = Get-NodeText $root "./*[local-name()='categoryName']"
                theme = Get-NodeText $root "./*[local-name()='theme']"
                widgets = @($widgets)
            })
        }
        catch {
            Write-Warning "Unable to parse dashboard $($entry.FullName): $($_.Exception.Message)"
        }
    }

    $requirements = New-Object System.Collections.ArrayList
    foreach ($requireNode in @($appNode.SelectNodes("./*[local-name()='requires']/*[local-name()='require']"))) {
        [void]$requirements.Add((Get-AttributeValue $requireNode 'appId'))
    }
    foreach ($dependNode in @($appNode.SelectNodes("./*[local-name()='depend']"))) {
        if (-not [string]::IsNullOrWhiteSpace($dependNode.InnerText)) {
            [void]$requirements.Add($dependNode.InnerText.Trim())
        }
    }

    $hash = (Get-FileHash -LiteralPath $resolvedAppPath -Algorithm SHA256).Hash
    $result = [ordered]@{
        meta = [ordered]@{
            name = Get-NodeText $appNode "./*[local-name()='name']"
            version = Get-NodeText $appNode "./*[local-name()='version']"
            build = Get-NodeText $appNode "./*[local-name()='buildNo']"
            description = Get-NodeText $appNode "./*[local-name()='description']"
            details = Get-NodeText $appNode "./*[local-name()='details']"
            releaseDate = Get-NodeText $appNode "./*[local-name()='releaseDate']"
            sourceFile = [System.IO.Path]::GetFileName($resolvedAppPath)
            sourceSha256 = $hash
            generatedAt = [DateTime]::UtcNow.ToString('o')
            requirements = @($requirements | Select-Object -Unique)
        }
        navigation = @($navigation | Sort-Object order, name)
        businessObjects = @($businessObjects | Sort-Object category, title)
        forms = @($forms | Sort-Object category, title)
        dataViews = @($dataViews | Sort-Object category, title)
        processes = @($processes | Sort-Object category, groupName, version)
        dashboards = @($dashboards)
        audit = [ordered]@{
            archiveEntries = $archive.Entries.Count
            businessObjectCount = $businessObjects.Count
            formCount = $forms.Count
            dataViewCount = $dataViews.Count
            processCount = $processes.Count
            dashboardCount = $dashboards.Count
            containsBusinessData = $false
            mode = 'configuration-based-replica'
        }
    }

    $json = $result | ConvertTo-Json -Depth 100 -Compress
    $outputExtension = [System.IO.Path]::GetExtension($OutputPath).ToLowerInvariant()
    $payload = if ($outputExtension -eq '.json') {
        $json + "`n"
    }
    else {
        "window.APP_DEFINITION = $json;`n"
    }
    [System.IO.File]::WriteAllText($OutputPath, $payload, (New-Object System.Text.UTF8Encoding($false)))

    [pscustomobject]@{
        OutputPath = (Resolve-Path -LiteralPath $OutputPath).Path
        BusinessObjects = $businessObjects.Count
        Forms = $forms.Count
        DataViews = $dataViews.Count
        Processes = $processes.Count
        Dashboards = $dashboards.Count
        NavigationGroups = $navigation.Count
    } | Format-List
}
finally {
    $archive.Dispose()
}
