const mongoose = require("mongoose");
const webpush = require("web-push");
const chaves = require("./chaves.json");

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/marketing-campaign";

// Load arguments
const winningCode = process.argv[2];
const message = process.argv[3];

if (!winningCode || !message) {
  console.log("Usage: node manda_msg <qrcode_value> \"<message>\"");
  console.log("Example: node manda_msg 123 \"Parabéns, você foi sorteado!\"");
  process.exit(1);
}

// Schemas
const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  pushSubscription: { type: Object, default: null }
});
const User = mongoose.model("User", UserSchema);

const QRCodeSchema = new mongoose.Schema({
  code: { type: String, required: true },
  username: { type: String, required: true },
  scanDate: { type: Date, default: Date.now }
});
const QRCode = mongoose.model("QRCode", QRCodeSchema);

// Configure web-push
const SUBJECT = "mailto:saymon.mar.pol@gmail.com";
webpush.setVapidDetails(SUBJECT, chaves.publicKey, chaves.privateKey);

async function sendNotification(subscription, text) {
  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: "Promoção Biscoitos Marca X",
        message: text,
      })
    );
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function run() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Conectado ao MongoDB para envio de notificações...");

    // Find all users who scanned this code
    const records = await QRCode.find({ code: winningCode });
    if (records.length === 0) {
      console.log(`Nenhum cliente cadastrou o QR-Code: "${winningCode}"`);
      await mongoose.disconnect();
      process.exit(0);
    }

    const uniqueUsernames = [...new Set(records.map(r => r.username))];
    console.log(`Encontrado(s) ${uniqueUsernames.length} usuário(s) que cadastraram o QR-Code "${winningCode}":`, uniqueUsernames);

    let sentCount = 0;
    let failCount = 0;
    let noSubCount = 0;

    for (const username of uniqueUsernames) {
      const user = await User.findOne({ username });
      if (!user) {
        console.log(`[Erro] Usuário não encontrado no banco: ${username}`);
        continue;
      }

      if (!user.pushSubscription) {
        console.log(`[Info] Usuário "${username}" não possui pushSubscription ativo.`);
        noSubCount++;
        continue;
      }

      console.log(`Enviando notificação para "${username}"...`);
      const result = await sendNotification(user.pushSubscription, message);
      if (result.success) {
        console.log(`[Sucesso] Notificação enviada para "${username}"`);
        sentCount++;
      } else {
        console.log(`[Falha] Erro ao enviar para "${username}":`, result.error);
        failCount++;
      }
    }

    console.log("\n--- Relatório de Envio ---");
    console.log(`Sucesso: ${sentCount}`);
    console.log(`Sem inscrição push: ${noSubCount}`);
    console.log(`Falhas: ${failCount}`);
    console.log("--------------------------");

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Erro durante o processo:", error);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
}

run();
