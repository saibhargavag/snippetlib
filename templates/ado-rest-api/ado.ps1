# Dot-source me:  . ./ado.ps1     Sets $OrgUrl, $Org, $Project, $Headers
$envFile = Join-Path $PSScriptRoot '.env'
if (Test-Path $envFile) {
  Get-Content $envFile | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object {
    $k, $v = $_ -split '=', 2; Set-Item -Path "env:$($k.Trim())" -Value $v.Trim()
  }
}
$OrgUrl  = $env:ADO_ORG_URL.TrimEnd('/')
$Org     = ($OrgUrl -split '/')[-1]      # organization name, for snippets that build full URLs
$Project = $env:ADO_PROJECT
if ($env:ADO_PAT) {
  $b64 = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes(":$($env:ADO_PAT)"))
  $Headers = @{ Authorization = "Basic $b64" }
} else {
  $token = az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798 --query accessToken -o tsv
  $Headers = @{ Authorization = "Bearer $token" }
}
