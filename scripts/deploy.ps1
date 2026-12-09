# Redeploy the established Firebase project using an authorized gcloud and Firebase CLI session.
[CmdletBinding()]
param([ValidateSet("all", "backend", "hosting")][string]$Target = "all")

$ErrorActionPreference = "Stop"
$projectId = "stageecrew"
$region = "us-central1"
$runtimeAccount = "stageecrew-app@$projectId.iam.gserviceaccount.com"
$root = Split-Path -Parent $PSScriptRoot

function Invoke-Checked([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed with exit code $LASTEXITCODE" }
}

Push-Location -LiteralPath $root
try {
    if ($Target -in @("all", "backend")) {
        $common = @("--gen2", "--project=$projectId", "--region=$region", "--runtime=python312",
                    "--source=backend", "--service-account=$runtimeAccount",
                    "--update-env-vars=GOOGLE_CLOUD_PROJECT=$projectId", "--quiet")
        Invoke-Checked gcloud (@("functions", "deploy", "stageecrew-api", "--entry-point=api",
            "--trigger-http", "--allow-unauthenticated", "--memory=512Mi", "--timeout=60s",
            "--max-instances=6", "--update-secrets=RESEND_API_KEY=RESEND_API_KEY:latest",
            "--update-env-vars=PUBLIC_URL=https://stagecrew.tech,INVITE_FROM=StageCrew <invites@stagecrew.tech>") + $common)
        Invoke-Checked gcloud (@("functions", "deploy", "stageecrew-planner", "--entry-point=plan_job",
            "--trigger-location=$region", "--trigger-service-account=$runtimeAccount",
            "--trigger-event-filters=type=google.cloud.firestore.document.v1.created,database=(default)",
            "--trigger-event-filters-path-pattern=document=jobs/{jobId}",
            "--memory=1Gi", "--timeout=480s", "--max-instances=4") + $common)
        Invoke-Checked gcloud @("run", "services", "add-iam-policy-binding", "stageecrew-planner",
            "--project=$projectId", "--region=$region", "--role=roles/run.invoker",
            "--member=serviceAccount:$runtimeAccount", "--quiet")
    }
    if ($Target -in @("all", "hosting")) {
        Invoke-Checked npm @("--prefix", "frontend", "ci")
        Invoke-Checked npm @("--prefix", "frontend", "run", "build")
        Invoke-Checked firebase @("deploy", "--only", "hosting,firestore:rules", "--project", $projectId)
    }
} finally {
    Pop-Location
}
