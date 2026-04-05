# Generate self-signed certificates for local HTTPS development

# Generate private key
openssl genrsa -out server.key 2048

# Generate certificate
openssl req -new -x509 -key server.key -out server.crt -days 365 \
  -subj "/C=TN/ST=Tunisia/L=Tunis/O=STB Bank/CN=localhost"

# Move certificates to path
mkdir -p .angular/ssl
mv server.key .angular/ssl/
mv server.crt .angular/ssl/

echo "Certificates generated in .angular/ssl/"
