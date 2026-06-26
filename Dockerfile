FROM node:18-alpine

# Installer Python et curl pour les tests réseau
RUN apk add --no-cache python3 py3-pip curl

WORKDIR /app

COPY package*.json ./

RUN npm install

# Installer les dependances Python
COPY scripts/requirements.txt ./scripts/
RUN pip3 install --no-cache-dir -r scripts/requirements.txt --break-system-packages

COPY . .

EXPOSE 3000

CMD ["node", "server.js"]
