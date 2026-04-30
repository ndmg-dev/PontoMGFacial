import * as tf from '@tensorflow/tfjs';
import * as faceapi from '@vladmandic/face-api';
import jpeg from 'jpeg-js';

let isLoaded = false;

async function loadModels() {
  if (isLoaded) return;
  await tf.setBackend('cpu');
  await tf.ready();
  // Usamos modelos estáveis hospedados via CDN ou local
  const MODEL_URL = 'https://vladmandic.github.io/face-api/model/';
  await Promise.all([
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
  ]);
  isLoaded = true;
  console.log("🚀 Server-Side AI Engine Ready (High Precision Mode)");
}

export async function getDescriptorFromImage(base64: string) {
  try {
    await loadModels();
    
    // Converte Base64 para Buffer
    const buffer = Buffer.from(base64.split(',')[1], 'base64');
    
    // Decodifica JPEG (Pure JS, sem canvas!)
    const rawData = jpeg.decode(buffer);
    
    // Converte para Tensor
    const tensor = tf.tidy(() => {
      const imgTensor = tf.tensor3d(rawData.data, [rawData.height, rawData.width, 4], 'int32');
      return imgTensor.slice([0, 0, 0], [-1, -1, 3]); // Remove canal Alpha (RGBA -> RGB)
    });

    // Detecta e Extrai Descriptor (Alta Precisão)
    const detection = await faceapi
      .detectSingleFace(tensor as any)
      .withFaceLandmarks()
      .withFaceDescriptor();

    tf.dispose(tensor); // Limpa memória

    if (!detection) return null;
    return Array.from(detection.descriptor);
  } catch (err) {
    console.error("❌ Erro no Processamento Facial:", err);
    return null;
  }
}

export function calculateDistance(d1: number[], d2: number[]) {
  return Math.sqrt(d1.reduce((acc, val, i) => acc + Math.pow(val - d2[i], 2), 0));
}
