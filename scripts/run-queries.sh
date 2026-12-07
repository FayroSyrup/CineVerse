#!/bin/bash
# Runs the provenance queries and saves the output for the report.
APP_USER=${APP_USER:-cineverse}
APP_USER_PASSWORD=${APP_USER_PASSWORD:-ChangeMe123}

MSYS_NO_PATHCONV=1 docker exec -w /db cineverse-oracle \
  sqlplus -s "$APP_USER/$APP_USER_PASSWORD@//localhost/XEPDB1" @60_provenance_queries.sql \
  > docs/query_results.txt
echo "Saved to docs/query_results.txt"