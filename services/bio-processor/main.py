from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import numpy as np
import base64
import cv2
import os
import requests

app = FastAPI(title="Bio-Sync MediaPipe Processor")

# Download the model if not exists
MODEL_PATH = "face_embedder.task"
MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_embedder/face_embedder/float32/1/face_embedder.task"

if not os.path.exists(MODEL_PATH):
    print("DOWNLOAD: Baixando modelo Face Embedder...")
    r = requests.get(MODEL_URL)
    with open(MODEL_PATH, "wb") as f:
        f.write(r.content)
    print("SUCCESS: Modelo baixado.")

# Inicializa o Embedder
base_options = python.BaseOptions(model_asset_path=MODEL_PATH)
options = vision.FaceEmbedderOptions(base_options=base_options)
embedder = vision.FaceEmbedder.create_from_options(options)

class RepresentRequest(BaseModel):
    image_base64: str

class MatchRequest(BaseModel):
    probe_image_base64: str
    candidates: list  # list of { "id": str, "embedding": list }
    threshold: float = 0.85 # Similarity threshold para MediaPipe (0 a 1)

def decode_image(img_base64):
    try:
        if "base64," in img_base64:
            img_base64 = img_base64.split("base64,")[1]
        img_data = base64.b64decode(img_base64)
        nparr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Erro ao decodificar imagem: {e}")

@app.post("/represent")
async def represent(req: RepresentRequest):
    try:
        img = decode_image(req.image_base64)
        rgb_img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_img)
        
        result = embedder.embed(mp_image)
        
        if not result.embeddings:
            return {"embedding": None, "error": "Nenhum rosto detectado"}
            
        embedding = result.embeddings[0].embedding.tolist()
        return {"embedding": embedding}
    except Exception as e:
        return {"embedding": None, "error": str(e)}

@app.post("/match")
async def match(req: MatchRequest):
    try:
        img = decode_image(req.probe_image_base64)
        rgb_img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_img)
        
        result = embedder.embed(mp_image)
        if not result.embeddings:
            return {"match_id": None, "error": "Nenhum rosto detectado na imagem"}
            
        probe_embedding_obj = result.embeddings[0]
        probe_embedding = np.array(probe_embedding_obj.embedding)
        
        best_match = None
        max_similarity = -1.0
        
        for cand in req.candidates:
            cand_embedding = np.array(cand["embedding"])
            
            # Cosine similarity
            similarity = np.dot(probe_embedding, cand_embedding) / (np.linalg.norm(probe_embedding) * np.linalg.norm(cand_embedding))
            
            if similarity > max_similarity:
                max_similarity = similarity
                best_match = cand["id"]

        if best_match and max_similarity >= req.threshold:
            return {"match_id": best_match, "similarity": float(max_similarity)}
        else:
            return {"match_id": None, "similarity": float(max_similarity), "error": "Baixa similaridade"}

    except Exception as e:
        return {"match_id": None, "error": str(e)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
