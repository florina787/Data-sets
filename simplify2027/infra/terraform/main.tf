# Simplify 2027 - AWS template. DESIGNED, NOT APPLIED. Do not run `terraform apply` outside an approved sandbox.
terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}
provider "aws" {
  region = var.region
}

variable "region" {
  default = "us-east-1"
}
variable "env" {
  default = "sandbox"
}
variable "image_uri" {
  description = "ECR image built from the repo Dockerfile"
}
variable "vpc_id" {}
variable "private_subnets" {
  type = list(string)
}

locals {
  name = "simplify2027-${var.env}"
}

resource "aws_kms_key" "lake" {
  description         = "${local.name} data lake"
  enable_key_rotation = true
}

resource "aws_s3_bucket" "zone" {
  for_each = toset(["bronze", "silver", "gold"])
  bucket   = "${local.name}-${each.key}"
  object_lock_enabled = each.key == "bronze"   # evidence is immutable
}
resource "aws_s3_bucket_versioning" "zone" {
  for_each = aws_s3_bucket.zone
  bucket   = each.value.id
  versioning_configuration { status = "Enabled" }
}
resource "aws_s3_bucket_server_side_encryption_configuration" "zone" {
  for_each = aws_s3_bucket.zone
  bucket   = each.value.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.lake.arn
    }
  }
}
resource "aws_s3_bucket_public_access_block" "zone" {
  for_each = aws_s3_bucket.zone
  bucket   = each.value.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_glue_catalog_database" "lake" {
  name = replace(local.name, "-", "_")
}

# value set out-of-band, never in code
resource "aws_secretsmanager_secret" "workday_oauth" {
  name = "${local.name}/workday-oauth"
}

resource "aws_cloudwatch_log_group" "app" {
  name              = "/ecs/${local.name}"
  retention_in_days = 90
}
resource "aws_ecs_cluster" "this" {
  name = local.name
}

resource "aws_iam_role" "task" {
  name = "${local.name}-task"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "ecs-tasks.amazonaws.com" }, Action = "sts:AssumeRole" }] })
}
resource "aws_iam_role_policy" "task" {
  role = aws_iam_role.task.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [
    { Effect = "Allow", Action = ["s3:GetObject", "s3:ListBucket"], Resource = [for b in aws_s3_bucket.zone : "${b.arn}*"] },
    { Effect = "Allow", Action = ["s3:PutObject"], Resource = ["${aws_s3_bucket.zone["gold"].arn}/scenarios/*"] },
    { Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = [aws_secretsmanager_secret.workday_oauth.arn] },
    { Effect = "Allow", Action = ["kms:Decrypt"], Resource = [aws_kms_key.lake.arn] }
  ] })
}

resource "aws_ecs_task_definition" "api" {
  family                   = "${local.name}-api"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 2048
  memory                   = 8192
  task_role_arn            = aws_iam_role.task.arn
  execution_role_arn       = aws_iam_role.task.arn
  container_definitions = jsonencode([{
    name = "api", image = var.image_uri, essential = true, portMappings = [{ containerPort = 8027 }],
    environment = [{ name = "SIMPLIFY_ALLOW_EXTERNAL_LLM", value = "0" }],
    secrets = [{ name = "WORKDAY_SECRET_ARN", valueFrom = aws_secretsmanager_secret.workday_oauth.arn }],
    logConfiguration = { logDriver = "awslogs", options = { "awslogs-group" = aws_cloudwatch_log_group.app.name, "awslogs-region" = var.region, "awslogs-stream-prefix" = "api" } }
  }])
}

resource "aws_security_group" "api" {
  name   = "${local.name}-api"
  vpc_id = var.vpc_id
  egress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_ecs_service" "api" {
  name            = "${local.name}-api"
  cluster         = aws_ecs_cluster.this.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = 1
  launch_type     = "FARGATE"
  network_configuration {
    subnets          = var.private_subnets
    security_groups  = [aws_security_group.api.id]
    assign_public_ip = false
  }
  # ALB, WAF and Cognito omitted from this template; see docs/AWS_ARCHITECTURE.md
}

resource "aws_budgets_budget" "cap" {
  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = "500"
  limit_unit   = "USD"
  time_unit    = "MONTHLY"
}
