Created dockerfiles for frontend and backend
added .dockerignore files
added ngix config for routing
added docker-compose.yml to run postgres locally
added skeleton of react so docker compose builds
![docker compose up output](image.png)

encountered rendering crash
added retry/wait so frontend will load and prevent crashes if data is empty

added frontend.yml - builds app and deploys to S3

added backend.yml - builds the backend docker, pushes to ecr, ssh-deploys to EC2
