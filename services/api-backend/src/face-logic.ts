import * as faceapi from 'face-api.js';
import * as tf from '@tensorflow/tfjs';
import { Canvas, Image, ImageData } from 'canvas';
import path from 'path';

// Monkey patch para rodar no Node sem dependências nativas de GPU
(faceapi.env as any).monkeyPatch({ Canvas, Image, ImageData });

let isLoaded = false;

export async function loadModels() {
  if (isLoaded) return;
  
  // Caminho absoluto para os modelos no servidor
  const modelPath = path.join(process.cwd(), 'public', 'models');
  
  try {
    console.log("📂 Carregando modelos de IA de alta precisão de:", modelPath);
    await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelPath);
    await faceapi.nets.faceLandmark68Net.loadFromDisk(modelPath);
    await faceapi.nets.faceRecognitionNet.loadFromDisk(modelPath);
    
    isLoaded = true;
    console.log("✅ Modelos SSD carregados com sucesso (Modo Compatibilidade).");
  } catch (err: any) {
    console.error("❌ Erro ao carregar modelos de IA:", err.message);
    throw new Error(`Falha na inicialização da IA: ${err.message}`);
  }
}

export async function getEmbeddingFromImage(base64Image: string) {
  try {
    await loadModels();
    
    const buffer = Buffer.from(base64Image.split(",")[1], 'base64');
    const img = new Image();
    img.src = buffer;

    const result = await faceapi
      .detectSingleFace(img as any)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!result) return null;
    return Array.from(result.descriptor);
  } catch (err: any) {
    console.error("❌ Erro no processamento da imagem:", err.message);
    return null;
  }
}

export function compareEmbeddings(desc1: number[], desc2: number[]) {
  return faceapi.euclideanDistance(desc1, desc2);
}
