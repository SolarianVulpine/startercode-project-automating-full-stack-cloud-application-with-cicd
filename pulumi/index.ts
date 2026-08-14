import * as pulumi from '@pulumi/pulumi';
import * as aws from '@pulumi/aws';

const config = new pulumi.Config();
const awsRegion = aws.config.region || config.get('aws:region') || 'us-east-1';

// Configs (set these with `pulumi config set <key>`; use --secret for sensitive values)
const dbPassword = config.requireSecret('dbPassword');
const ec2KeyName = config.get('keyName'); // optional existing EC2 key pair name

// 1) VPC + Subnets
const vpc = new aws.ec2.Vpc('project-vpc', {
        cidrBlock: '10.0.0.0/16',
        enableDnsHostnames: true,
        enableDnsSupport: true,
        tags: { Name: 'project-vpc' },
});

const publicSubnet = new aws.ec2.Subnet('public-subnet', {
        vpcId: vpc.id,
        cidrBlock: '10.0.1.0/24',
        mapPublicIpOnLaunch: true,
        tags: { Name: 'public-subnet' },
});

const privateSubnet = new aws.ec2.Subnet('private-subnet', {
        vpcId: vpc.id,
        cidrBlock: '10.0.2.0/24',
        mapPublicIpOnLaunch: false,
        tags: { Name: 'private-subnet' },
});

const igw = new aws.ec2.InternetGateway('vpc-igw', { vpcId: vpc.id });

const publicRouteTable = new aws.ec2.RouteTable('public-rt', {
        vpcId: vpc.id,
        routes: [
                {
                        cidrBlock: '0.0.0.0/0',
                        gatewayId: igw.id,
                },
        ],
});

new aws.ec2.RouteTableAssociation('public-rt-assoc', {
        subnetId: publicSubnet.id,
        routeTableId: publicRouteTable.id,
});

// 2) Security Groups
const frontendSg = new aws.ec2.SecurityGroup('frontend-sg', {
        vpcId: vpc.id,
        description: 'Allow HTTP',
        ingress: [
                { protocol: 'tcp', fromPort: 80, toPort: 80, cidrBlocks: ['0.0.0.0/0'] },
        ],
        egress: [{ protocol: '-1', fromPort: 0, toPort: 0, cidrBlocks: ['0.0.0.0/0'] }],
});

const backendSg = new aws.ec2.SecurityGroup('backend-sg', {
        vpcId: vpc.id,
        description: 'Allow API access from frontend',
        ingress: [],
        egress: [{ protocol: '-1', fromPort: 0, toPort: 0, cidrBlocks: ['0.0.0.0/0'] }],
});

// allow backend SG from frontend SG on port 3001
new aws.ec2.SecurityGroupRule('backend-from-frontend', {
        type: 'ingress',
        fromPort: 3001,
        toPort: 3001,
        protocol: 'tcp',
        securityGroupId: backendSg.id,
        sourceSecurityGroupId: frontendSg.id,
});

// DB SG allowing Postgres only from backend
const dbSg = new aws.ec2.SecurityGroup('db-sg', {
        vpcId: vpc.id,
        description: 'Allow Postgres from backend',
        ingress: [],
        egress: [{ protocol: '-1', fromPort: 0, toPort: 0, cidrBlocks: ['0.0.0.0/0'] }],
});

new aws.ec2.SecurityGroupRule('db-from-backend', {
        type: 'ingress',
        fromPort: 5432,
        toPort: 5432,
        protocol: 'tcp',
        securityGroupId: dbSg.id,
        sourceSecurityGroupId: backendSg.id,
});

// 3) S3 Bucket for frontend (static website)
const siteBucket = new aws.s3.Bucket('site-bucket', {
        acl: 'public-read',
        website: { indexDocument: 'index.html' },
        tags: { Name: 'frontend-site' },
});

function publicReadPolicyForBucket(bucketName: pulumi.Input<string>) {
        return pulumi.all([bucketName]).apply(([name]) => JSON.stringify({
                Version: '2012-10-17',
                Statement: [
                        {
                                Sid: 'PublicReadGetObject',
                                Effect: 'Allow',
                                Principal: '*',
                                Action: ['s3:GetObject'],
                                Resource: [`arn:aws:s3:::${name}/*`],
                        },
                ],
        }));
}

new aws.s3.BucketPolicy('bucket-policy', {
        bucket: siteBucket.id,
        policy: publicReadPolicyForBucket(siteBucket.id),
});

// 4) IAM role for EC2 (allow SSM and SecretsManager/SSM access minimal)
const ec2Role = new aws.iam.Role('ec2-role', {
        assumeRolePolicy: aws.iam.assumeRolePolicyForPrincipal({ Service: 'ec2.amazonaws.com' }),
});

new aws.iam.RolePolicyAttachment('ec2-ssm-attach', {
        role: ec2Role.name,
        policyArn: 'arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore',
});

new aws.iam.RolePolicyAttachment('ec2-s3-ro', {
        role: ec2Role.name,
        policyArn: 'arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess',
});

const ec2Profile = new aws.iam.InstanceProfile('ec2-instance-profile', { role: ec2Role.name });

// 5) EC2 Instance (backend host) with user-data to install Docker
const ami = aws.ec2.getAmi({
        filters: [{ name: 'name', values: ['amzn2-ami-hvm-*-x86_64-gp2'] }],
        owners: ['amazon'],
        mostRecent: true,
});

const userData = `#!/bin/bash
yum update -y
amazon-linux-extras install docker -y || yum install -y docker
service docker start
usermod -a -G docker ec2-user
docker run -d -p 3001:3001 --name backend nginx:stable-alpine
`;

const server = new aws.ec2.Instance('backend-ec2', {
        instanceType: 't3.micro',
        ami: ami.then(a => a.id),
        subnetId: publicSubnet.id,
        associatePublicIpAddress: true,
        vpcSecurityGroupIds: [backendSg.id],
        keyName: ec2KeyName || undefined,
        iamInstanceProfile: ec2Profile.name,
        userData: userData,
        tags: { Name: 'backend-ec2' },
});

// 6) RDS Postgres in private subnet
const dbSubnetGroup = new aws.rds.SubnetGroup('db-subnet-group', {
        subnetIds: [privateSubnet.id],
        tags: { Name: 'db-subnet-group' },
});

const db = new aws.rds.Instance('app-db', {
        engine: 'postgres',
        engineVersion: '15.3',
        instanceClass: 'db.t3.micro',
        allocatedStorage: 20,
        dbSubnetGroupName: dbSubnetGroup.id,
        vpcSecurityGroupIds: [dbSg.id],
        skipFinalSnapshot: true,
        username: 'dbadmin',
        password: dbPassword,
        publiclyAccessible: false,
        tags: { Name: 'app-db' },
});

// Exports
export const vpcId = vpc.id;
export const publicSubnetId = publicSubnet.id;
export const privateSubnetId = privateSubnet.id;
export const frontendSecurityGroupId = frontendSg.id;
export const backendSecurityGroupId = backendSg.id;
export const dbSecurityGroupId = dbSg.id;
export const siteBucketName = siteBucket.bucket;
export const siteEndpoint = siteBucket.websiteEndpoint;
export const ec2PublicIp = server.publicIp;
export const rdsEndpoint = db.endpoint;
