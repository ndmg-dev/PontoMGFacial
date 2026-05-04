import * as tf from '@tensorflow/tfjs';
import * as faceapi from '@vladmandic/face-api';
import jpeg from 'jpeg-js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let isLoaded = false;
let isLoading = false;

// Caminho local para os modelos (dentro de public/models na raiz da api)
const MODELS_PATH = path.join(__dirname, '../public/models');

export async function loadModels() {
  if (isLoaded || isLoading) return;
  isLoading = true;
  try {
    console.log(`⏳ Carregando Motor de IA Flash (TinyFace) de: ${MODELS_PATH}`);
    
    await tf.setBackend('cpu');
    await tf.ready();
    
    // Usando TinyFaceDetector que já existe localmente e é muito mais rápido
    await faceapi.nets.tinyFaceDetector.loadFromDisk(MODELS_PATH);
    await faceapi.nets.faceLandmark68Net.loadFromDisk(MODELS_PATH);
    await faceapi.nets.faceRecognitionNet.loadFromDisk(MODELS_PATH);
    
    isLoaded = true;
    isLoading = false;
    console.log("🚀 Motor de IA Flash Carregado com Sucesso!");
  } catch (err: any) {
    isLoading = false;
    console.error("❌ Erro ao carregar IA Local:", err.message);
  }
}

// Inicia em background
loadModels();

export async function getDescriptorFromImage(base64: string) {
  try {
    if (!isLoaded) {
      await loadModels();
      if (!isLoaded) {
        console.warn("⚠️ Tentativa de reconhecimento com motor ainda carregando.");
        return null;
      }
    }
    
    // Remove cabeçalho base64 e decodifica JPEG
    const buffer = Buffer.from(base64.split(',')[1], 'base64');
    const rawData = jpeg.decode(buffer, { useTArray: true }); 
    
    const descriptor = await tf.tidy(() => {
      const imgTensor = tf.tensor3d(rawData.data, [rawData.height, rawData.width, 4], 'int32');
      const rgbTensor = imgTensor.slice([0, 0, 0], [-1, -1, 3]); 
      
      // Detecção Flash (TinyFace)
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

export { isLoaded };
