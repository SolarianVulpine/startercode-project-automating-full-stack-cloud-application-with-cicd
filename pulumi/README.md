# Pulumi Infrastructure (TypeScript)

This folder contains a minimal Pulumi TypeScript project that provisions:

- A VPC with a public and private subnet
- Security groups for frontend, backend, and RDS
- An S3 bucket configured for static website hosting
- An EC2 instance (user-data installs Docker and runs a sample container)
- An RDS PostgreSQL instance in a private subnet
- An IAM role and instance profile for the EC2 instance

Prerequisites

- Install Pulumi: https://www.pulumi.com/docs/get-started/
- Install Node.js (>=18) and npm
- Configure AWS credentials (e.g., `aws configure` or environment variables)

Quick start

```bash
cd pulumi
npm install

# Set AWS region (optional)
pulumi config set aws:region us-east-1

# Set a database password (use --secret)
pulumi config set dbPassword --secret YOUR_DB_PASSWORD

# Optionally set an EC2 key pair name already present in your account
pulumi config set keyName my-ec2-key

# Preview and apply
pulumi preview
pulumi up
```

Notes & next steps

- The EC2 user-data currently pulls and runs a sample `nginx` container on port `3001` as a placeholder. Replace with your backend deployment steps (pull your backend image or run Docker Compose).
- The S3 bucket is publicly readable for website hosting. For production, consider using CloudFront with Origin Access Control (OAC) for secure access and HTTPS.
- The RDS instance password is stored in Pulumi config (encrypted if set with `--secret`). For production, consider using AWS Secrets Manager and granting the EC2 role least-privilege access.

Security

- The example restricts RDS access to the backend security group and the backend to only accept traffic from the frontend security group on port 3001. Adjust ports and rules to your architecture.

Cleanup

```bash
pulumi destroy
pulumi stack rm
```
