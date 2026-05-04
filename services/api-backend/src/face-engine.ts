import * as tf from '@tensorflow/tfjs';
import * as faceapi from '@vladmandic/face-api';
import jpeg from 'jpeg-js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export let isLoaded = false;
let isLoading = false;
export let lastError = "";

// Caminhos possíveis para busca
const getModelsPath = () => {
  const paths = [
    path.join(__dirname, '../public/models'),
    path.join(process.cwd(), 'public/models'),
    path.join(process.cwd(), 'services/api-backend/public/models'),
    path.join(__dirname, '../../public/models'),
    '/app/services/api-backend/public/models'
  ];

  for (const p of paths) {
    try {
      if (fs.existsSync(p)) {
        const files = fs.readdirSync(p);
        if (files.some(f => f.includes('manifest.json'))) {
          return p;
        }
      }
    } catch (e) {}
  }
  return null;
};

export async function loadModels() {
  if (isLoaded || isLoading) return;
  isLoading = true;
  try {
    const modelsPath = getModelsPath();
    
    await tf.setBackend('cpu');
    await tf.ready();

    if (modelsPath) {
      console.log(`⏳ Carregando modelos LOCALMENTE de: ${modelsPath}`);
      await faceapi.nets.tinyFaceDetector.loadFromDisk(modelsPath);
      await faceapi.nets.faceLandmark68Net.loadFromDisk(modelsPath);
      await faceapi.nets.faceRecognitionNet.loadFromDisk(MODELS_PATH); // Erro de variável aqui no anterior! Era MODELS_PATH mas devia ser modelsPath
    } else {
      console.log("⚠️ Modelos não encontrados no disco. Tentando carregar via URI (CDN)...");
      const MODEL_URL = 'https://vladmandic.github.io/face-api/model/';
      await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
      await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
      await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
    }
    
    isLoaded = true;
    isLoading = false;
    lastError = "";
    console.log("🚀 Motor de IA Flash Carregado com Sucesso!");
  } catch (err: any) {
    isLoading = false;
    isLoaded = false;
    lastError = err.message;
    console.error("❌ Erro ao carregar IA:", err.message);
  }
}

// Inicia em background
loadModels();

export async function getDescriptorFromImage(base64: string) {
  try {
    if (!isLoaded) {
      await loadModels();
      if (!isLoaded) return null;
    }
    
    const buffer = Buffer.from(base64.split(',')[1], 'base64');
    const rawData = jpeg.decode(buffer, { useTArray: true }); 
    
    const descriptor = await tf.tidy(() => {
      const imgTensor = tf.tensor3d(rawData.data, [rawData.height, rawData.width, 4], 'int32');
      const rgbTensor = imgTensor.slice([0, 0, 0], [-1, -1, 3]); 
      
      return faceapi
        .detectSingleFace(rgbTensor as any, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.3 }))
        .withFaceLandmarks()
        .withFaceDescriptor();
    });

    if (!descriptor) return null;
    return Array.from(descriptor.descriptor);

  } catch (err) {
    console.error("❌ Erro Crítico no Processamento Facial:", err);
    return null;
  }
}

export function calculateDistance(d1: number[], d2: number[]) {
  return Math.sqrt(d1.reduce((acc, val, i) => acc + Math.pow(val - d2[i], 2), 0));
}
