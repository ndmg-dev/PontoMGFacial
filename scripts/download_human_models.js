import fs from 'fs';
import path from 'path';
import https from 'https';

const MODELS_DIR = path.join(process.cwd(), 'apps', 'kiosk', 'public', 'models', 'human');

const MODELS = [
  'https://vladmandic.github.io/human-models/models/blazeface-back.json',
  'https://vladmandic.github.io/human-models/models/blazeface-back.bin',
  'https://vladmandic.github.io/human-models/models/mobilefacenet.json',
  'https://vladmandic.github.io/human-models/models/mobilefacenet.bin'
];

if (!fs.existsSync(MODELS_DIR)) {
  fs.mkdirSync(MODELS_DIR, { recursive: true });
}

async function downloadFile(url) {
  const fileName = path.basename(url);
  const filePath = path.join(MODELS_DIR, fileName);
  
  return new Promise((resolve, reject) => {
    console.log(`Baixando: ${fileName}...`);
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Falha ao baixar ${fileName}: Status ${res.statusCode}`));
        return;
      }
      
      const fileStream = fs.createWriteStream(filePath);
      res.pipe(fileStream);
      
      fileStream.on('finish', () => {
        fileStream.close();
        console.log(`✅ ${fileName} baixado.`);
        resolve();
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

async function main() {
  console.log('Iniciando download dos modelos do Human...');
  for (const model of MODELS) {
    try {
      await downloadFile(model);
    } catch (err) {
      console.error(`Erro ao baixar ${model}:`, err.message);
    }
  }
  console.log('\nFinalizado! Modelos salvos em:', MODELS_DIR);
}

main();
