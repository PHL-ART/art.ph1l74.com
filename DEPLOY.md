# Deployment Notes

## First Deploy

Before the app can serve requests, run Prisma migrations against the production database:

```bash
npx prisma migrate deploy
```

Run the command from a checkout of the revision being deployed with access to the target database. Apply migrations before starting the new web container.

## S3 CORS

The web container reads `S3_ENDPOINT` and `S3_BUCKET` from its Compose environment at runtime. For FirstVDS, use `S3_ENDPOINT=firsts3.ru`. Updating those values on the VPS requires recreating the web container. For a different provider, set the GitHub Actions variable `S3_ENDPOINT` to the same hostname before building. It adds that host to the image optimizer allowlist.

Run once before first deploy:
```bash
export S3_ENDPOINT=firsts3.ru
export S3_BUCKET=your-bucket
export S3_REGION=default
export S3_ACCESS_KEY=...
export S3_SECRET_KEY=...
export CORS_JSON='{"CORSRules":[{"AllowedOrigins":["https://art.ph1l74.com","http://localhost:3000"],"AllowedMethods":["PUT","GET","HEAD"],"AllowedHeaders":["Content-Type","x-amz-acl"],"MaxAgeSeconds":3600}]}'
bash scripts/setup-s3-cors.sh
```
