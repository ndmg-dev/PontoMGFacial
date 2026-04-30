import * as tf from '@tensorflow/tfjs';
import * as faceapi from '@vladmandic/face-api';
import jpeg from 'jpeg-js';

let isLoaded = false;
let isLoading = false;

async function loadModels() {
  if (isLoaded || isLoading) return;
  isLoading = true;
  try {
    console.log("⏳ Carregando Motores de IA (Modo Ultra-Leve)...");
    await tf.setBackend('cpu');
    await tf.ready();
    
    // Modelos via CDN
    const MODEL_URL = 'https://vladmandic.github.io/face-api/model/';
    
    // USANDO TINY NO SERVIDOR TAMBÉM (PARA EVITAR TIMEOUT E CORS ERRORS)
    await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
    await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
    await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
    
    isLoaded = true;
    isLoading = false;
    console.log("🚀 Motores de IA Prontos no Servidor!");
  } catch (err) {
    isLoading = false;
    console.error("❌ Erro ao carregar IA no servidor:", err);
  }
}

// Carrega em background
loadModels();

export async function getDescriptorFromImage(base64: string) {
  try {
    if (!isLoaded) {
      await loadModels();
      if (!isLoaded) return null;
    }
    
    const buffer = Buffer.from(base64.split(',')[1], 'base64');
    const rawData = jpeg.decode(buffer);
    
    // Processamento seguro com TinyFaceDetector (Rápido e Leve)
    const descriptor = await tf.tidy(async () => {
      const imgTensor = tf.tensor3d(rawData.data, [rawData.height, rawData.width, 4], 'int32');
      const rgbTensor = imgTensor.slice([0, 0, 0], [-1, -1, 3]); 
      
      const detection = await faceapi
        .detectSingleFace(rgbTensor as any, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.1 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      return detection ? Array.from(detection.descriptor) : null;
    });

    return descriptor;
  } catch (err) {
    console.error("❌ Erro no Processamento Facial:", err);
    return null;
  }
}

export function calculateDistance(d1: number[], d2: number[]) {
  return Math.sqrt(d1.reduce((acc, val, i) => acc + Math.pow(val - d2[i], 2), 0));
}
