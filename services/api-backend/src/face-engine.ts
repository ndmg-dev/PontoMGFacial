import * as tf from '@tensorflow/tfjs';
import * as faceapi from '@vladmandic/face-api';
import jpeg from 'jpeg-js';

let isLoaded = false;
let isLoading = false;

async function loadModels() {
  if (isLoaded || isLoading) return;
  isLoading = true;
  try {
    console.log("⏳ Carregando Motor de IA de Alta Precisão (SSD Mobilenet)...");
    await tf.setBackend('cpu');
    await tf.ready();
    
    const MODEL_URL = 'https://vladmandic.github.io/face-api/model/';
    
    // VOLTANDO PARA O SSD MOBILENET (MUITO MAIS PRECISO QUE O TINY)
    await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL);
    await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
    await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
    
    isLoaded = true;
    isLoading = false;
    console.log("🚀 Motor de IA SSD Carregado com Sucesso!");
  } catch (err) {
    isLoading = false;
    console.error("❌ Erro ao carregar IA SSD:", err);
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
    
    // Remove cabeçalho base64 e decodifica JPEG
    const buffer = Buffer.from(base64.split(',')[1], 'base64');
    const rawData = jpeg.decode(buffer, { useTArray: true }); // tArray para performance
    
    // Processamento de Alta Precisão
    const descriptor = await tf.tidy(() => {
      // 1. Converte para Tensor 3D (RGBA -> RGB)
      const imgTensor = tf.tensor3d(rawData.data, [rawData.height, rawData.width, 4], 'int32');
      const rgbTensor = imgTensor.slice([0, 0, 0], [-1, -1, 3]); 
      
      // 2. Detecção com SSD (Motor Profissional)
      return faceapi
        .detectSingleFace(rgbTensor as any, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 })) // Mais sensível (0.3 vs 0.5)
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
