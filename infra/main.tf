# 認証は HCP Terraform の環境変数 VERCEL_API_TOKEN（Sensitive）から読む
provider "vercel" {
  team = "team_pQPtn4pi8bxpydBVfK4a9xbS" # yusukeohno16s-projects
}

resource "vercel_project" "site" {
  name      = "selecao-ai"
  framework = "nextjs"

  # 同じ SHA の Preview を GitHub Deployments / statuses から検証するために必要。
  git_provider_options = {
    create_deployments = true
  }

  git_repository = {
    type              = "github"
    repo              = "selecao-inc/selecao-ai"
    production_branch = "main"
  }
}

resource "vercel_project_domain" "apex" {
  project_id = vercel_project.site.id
  domain     = "selecao.ai"
}

resource "vercel_project_domain" "www" {
  project_id = vercel_project.site.id
  domain     = "www.selecao.ai"
  redirect   = vercel_project_domain.apex.domain
  # 恒久的な正規化なので 308 を明示する（未指定だと API 既定に依存する）
  redirect_status_code = 308
}

# 復号値は sensitive のまま扱う。CI 予約キーは従来どおりトップレベルに置く。
data "sops_file" "secrets" {
  source_file = "${path.module}/secrets.enc.yaml"

  lifecycle {
    postcondition {
      # data の flatten は数値/null も文字列にするため、元の raw で構造と型を検査する。
      # 環境の省略は空と同じ扱い。既存の CI 予約キーだけのファイルも受け付ける。
      condition = try(alltrue([
        for name, entries in yamldecode(self.raw) :
        name == "GITHUB_ACTIONS_VERCEL_AUTOMATION_BYPASS_SECRET" ?
        (entries != null && jsonencode(entries) == jsonencode(tostring(entries))) :
        (contains(["production", "preview"], name) && can(keys(entries)) && !contains(try(keys(entries), []), "GITHUB_ACTIONS_VERCEL_AUTOMATION_BYPASS_SECRET") && alltrue([
          for value in entries : value != null && jsonencode(value) == jsonencode(tostring(value))
        ]))
      ]) && can(keys(yamldecode(self.raw))), false)
      error_message = "秘密情報は production / preview の文字列マップと、トップレベルの CI 予約文字列だけを指定してください。"
    }
    postcondition {
      # 送信フラグも値によらず禁止する。false や空文字でも Preview へ鍵を配る設定を見逃さない。
      condition = length(setintersection(toset(try(keys(yamldecode(self.raw).preview), [])), toset([
        "NOTION_TOKEN", "CONTACT_NOTION_DATA_SOURCE_ID", "SLACK_WEBHOOK_URL",
        "SMTP_USER", "SMTP_APP_PASSWORD", "CONTACT_SEND_ENABLED",
      ]))) == 0
      error_message = "問い合わせ・お知らせ用の本番専用キーは production だけに置いてください。"
    }
  }
}

locals {
  site_secrets = yamldecode(data.sops_file.secrets.raw)
  # 値を含めず環境名とキー名だけを列挙する。JSON の組で区切り文字による ID 衝突も避ける。
  site_secret_ids = nonsensitive(toset(flatten([
    for environment in ["production", "preview"] : [
      for key in try(keys(local.site_secrets[environment]), []) : jsonencode([environment, key])
    ]
  ])))
}

resource "vercel_project_environment_variable" "secret" {
  for_each = local.site_secret_ids

  project_id = vercel_project.site.id
  key        = jsondecode(each.key)[1]
  value      = local.site_secrets[jsondecode(each.key)[0]][jsondecode(each.key)[1]]
  target     = [jsondecode(each.key)[0]]
  sensitive  = true
}

# #156 の既存変数を再作成せず引き継ぎ、target から Preview だけを外す（2026-12-24 大野決定）。
moved {
  from = vercel_project_environment_variable.secret["NOTION_TOKEN"]
  to   = vercel_project_environment_variable.secret["[\"production\",\"NOTION_TOKEN\"]"]
}
