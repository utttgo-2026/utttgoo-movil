# Run locally with a Seller test session. The bearer is read without echo and is never printed.
$ErrorActionPreference = 'Stop'
$origin = 'https://3.129.142.54.nip.io'
$secret = Read-Host 'Access token de una sesion Seller de prueba' -AsSecureString
$token = [Net.NetworkCredential]::new('', $secret).Password
if ($token -notmatch '^[^\s]+$') { throw 'Access token no valido.' }
$name = Read-Host 'Nombre del alimento de prueba'
$rawIngredients = Read-Host 'Ingredientes separados por coma (opcional)'
$tone = Read-Host 'Tono: neutral, friendly o concise'
$ingredients = if ($rawIngredients.Trim()) { @($rawIngredients.Split(',') | ForEach-Object { $_.Trim() }) } else { @() }
$name = $name.Trim()
if (!$name -or $name.Length -gt 120 -or $tone -cnotin @('neutral','friendly','concise') -or @($ingredients).Count -gt 20 -or @($ingredients | Where-Object { !$_.Length -or $_.Length -gt 60 }).Count) { throw 'Datos de prueba no validos.' }
$headers = @{ Authorization = "Bearer $token"; Accept = 'application/json' }
function Invoke-Probe($path, $method, $body = $null) {
  $timer = [Diagnostics.Stopwatch]::StartNew()
  try {
    $options = @{ Uri = "$origin$path"; Headers = $headers; Method = $method; MaximumRedirection = 0; TimeoutSec = 35; UseBasicParsing = $true }
    if ($null -ne $body) { $options.ContentType = 'application/json; charset=utf-8'; $options.Body = [Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Compress)) }
    $response = Invoke-WebRequest @options
    return @{ status = [int]$response.StatusCode; durationMs = $timer.ElapsedMilliseconds; parsed = ($response.Content | ConvertFrom-Json); correlation = $response.Headers['X-Correlation-Id'] }
  } catch {
    $response = $_.Exception.Response
    if (!$response) { return @{ status = $null; durationMs = $timer.ElapsedMilliseconds; transport = $_.Exception.GetType().Name } }
    $details = $null
    try {
      if ($_.ErrorDetails.Message) { $details = $_.ErrorDetails.Message | ConvertFrom-Json }
      else { $reader = [IO.StreamReader]::new($response.GetResponseStream()); try { $details = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() } }
    } catch { }
    return @{ status = [int]$response.StatusCode; durationMs = $timer.ElapsedMilliseconds; parsed = $details; correlation = $response.Headers['X-Correlation-Id'] }
  }
}
try {
  $identity = Invoke-Probe '/api/v1/auth/me' 'GET'
  $seller = Invoke-Probe '/api/v1/sellers/me' 'GET'
  if ($identity.status -ne 200 -or $identity.parsed.accountStatus -ne 'Active' -or 'Seller' -cnotin $identity.parsed.roles -or $seller.status -ne 200 -or $seller.parsed.isActive -ne $true) {
    "Verificacion Seller no confirmada: auth/me HTTP $($identity.status); sellers/me HTTP $($seller.status). No se invoco Bedrock."
    exit 1
  }
  $result = Invoke-Probe '/api/v1/products/generate-description' 'POST' @{ name = $name; ingredients = @($ingredients); tone = $tone }
  $payload = $result.parsed
  $correlation = if ($result.correlation) { $result.correlation } else { $payload.correlationId }
  [pscustomobject]@{ utc = [DateTime]::UtcNow.ToString('o'); method = 'POST'; url = "$origin/api/v1/products/generate-description";
    httpStatus = $result.status; durationMs = $result.durationMs; transport = $result.transport;
    code = if ($result.status -ne 200 -and $payload.code -match '^[A-Z_]{1,64}$') { $payload.code };
    correlationId = if ($correlation -match '^[A-Za-z0-9:-]{8,100}$') { $correlation };
    suggestedDescription = if ($result.status -eq 200) { $payload.suggestedDescription };
    model = if ($result.status -eq 200) { $payload.model };
    generatedAt = if ($result.status -eq 200) { $payload.generatedAt } } | ConvertTo-Json
} finally {
  Remove-Variable token,secret,headers -ErrorAction SilentlyContinue
}
