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

// Tenta localizar a pasta de modelos em diferentes níveis (dev vs docker)
const getModelsPath = () => {
  const paths = [
    path.join(__dirname, '../public/models'),
    path.join(process.cwd(), 'public/models'),
    path.join(process.cwd(), 'services/api-backend/public/models'),
    '/app/services/api-backend/public/models'
  ];

  for (const p of paths) {
    if (fs.existsSync(p)) {
      const files = fs.readdirSync(p);
      if (files.some(f => f.includes('manifest.json'))) {
        return p;
      }
    }
  }
  return paths[0]; // Fallback para o primeiro
};

const MODELS_PATH = getModelsPath();

export async function loadModels() {
  if (isLoaded || isLoading) return;
  isLoading = true;
  try {
    console.log(`⏳ Iniciando carga de modelos de: ${MODELS_PATH}`);
    
    if (!fs.existsSync(MODELS_PATH)) {
      throw new Error(`Pasta de modelos não encontrada: ${MODELS_PATH}`);
    }

    await tf.setBackend('cpu');
    await tf.ready();
    
    await faceapi.nets.tinyFaceDetector.loadFromDisk(MODELS_PATH);
    await faceapi.nets.faceLandmark68Net.loadFromDisk(MODELS_PATH);
    await faceapi.nets.faceRecognitionNet.loadFromDisk(MODELS_PATH);
    
    isLoaded = true;
    isLoading = false;
    lastError = "";
    console.log("🚀 Motor de IA Flash Carregado com Sucesso!");
  } catch (err: any) {
    isLoading = false;
    isLoaded = false;
    lastError = err.message;
    console.error("❌ Erro ao carregar IA Local:", err.message);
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
