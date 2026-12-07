# Runs the provenance queries and saves the output for the report.
$user = if ($env:APP_USER) { $env:APP_USER } else { "cineverse" }
$pass = if ($env:APP_USER_PASSWORD) { $env:APP_USER_PASSWORD } else { "ChangeMe123" }

docker exec -w /db cineverse-oracle sqlplus -s "${user}/${pass}@//localhost/XEPDB1" "@60_provenance_queries.sql" |
  Out-File -Encoding utf8 docs\query_results.txt
Write-Host "Saved to docs/query_results.txt"