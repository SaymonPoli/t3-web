# Promoção Biscoitos Marca X (PWA + Push Notifications + MongoDB + QR Code)

Este projeto implementa uma campanha de marketing móvel PWA com leitura de QR-Codes das embalagens de biscoito e envio de notificações push em caso de sorteio.

A documentação detalhada da arquitetura está disponível em: [Arquitetura.md](file:///home/saymonmp/Documents/ufsc/web/t3-web/Arquitetura.md).

---

## Como Executar o Projeto

### Passo 1: Executar o MongoDB (Docker Compose)
Inicie o banco de dados MongoDB em segundo plano:
```bash
docker compose up -d
```

### Passo 2: Configurar e Iniciar o Backend
Acesse a pasta `/server`, instale as dependências e inicie o servidor:
```bash
cd server
npm install
npm start
```
O servidor estará rodando em: `http://localhost:4500`

### Passo 3: Iniciar o Frontend Vue (Desenvolvimento)
Abra outro terminal, acesse a pasta `/client`, instale as dependências e inicie o servidor Vite:
```bash
cd client
npm install
npm run dev
```
O frontend estará acessível em: `http://localhost:5173`. As requisições de API (`/api/*`) são automaticamente roteadas para o backend na porta `4500` via proxy interno do Vite.

*(Nota: Para simular o PWA instalado no celular ou testar as APIs de câmera/notificações push de forma correta, acesse pelo navegador do seu dispositivo móvel usando o IP local da sua rede, ou utilize o Chrome DevTools com simulação de ambiente móvel/HTTPS local).*

---

## Como Enviar Notificações Push (Sorteio)

Quando a promoção terminar e um QR-Code for sorteado, você pode enviar notificações automáticas para todos os clientes que cadastraram aquele código específico.

Execute o seguinte comando de dentro da pasta `/server`:
```bash
node manda_msg <codigo_qrcode> "<mensagem_do_sorteio>"
```

**Exemplo:**
```bash
node manda_msg 123 "Parabéns, você foi sorteado na promoção dos produtos X, entre em contato para receber seu prêmio"
```

O script CLI irá:
1. Conectar-se ao banco de dados MongoDB.
2. Identificar todos os usuários que cadastraram o QR-Code `123`.
3. Disparar a notificação push criptografada (VAPID) para o navegador desses participantes.