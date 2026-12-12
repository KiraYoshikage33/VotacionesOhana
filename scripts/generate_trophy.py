"""Genera el modelo 3D del trofeo a partir de una imagen con TRELLIS (Microsoft, licencia MIT)
usando su demo gratuita de Hugging Face.

Uso:
    pip install gradio_client
    python scripts/generate_trophy.py legacy/Recursos/OhanaTrofeo.png salida.glb [semilla]
    node scripts/build-trophy.mjs salida.glb      # optimiza y lo deja en public/models/trofeo.glb

Sin cuenta, la demo da unos pocos minutos de GPU al día. Con una cuenta gratuita de Hugging Face
se puede poner su token en la variable HF_TOKEN para tener más cuota.
"""
import os
import shutil
import sys

from gradio_client import Client, handle_file

image, out = sys.argv[1], sys.argv[2]
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 7

token = os.environ.get("HF_TOKEN")
try:  # gradio_client 2.x llama "token" a lo que antes era "hf_token"
    client = Client("trellis-community/TRELLIS", token=token, verbose=False)
except TypeError:
    client = Client("trellis-community/TRELLIS", hf_token=token, verbose=False)
client.predict(api_name="/start_session")
result = client.predict(
    image=handle_file(image),
    multiimages=[],
    seed=seed,
    ss_guidance_strength=7.5,
    ss_sampling_steps=12,
    slat_guidance_strength=3.0,
    slat_sampling_steps=12,
    multiimage_algo="stochastic",
    mesh_simplify=0.9,
    texture_size=1024,
    api_name="/generate_and_extract_glb",
)

for item in result:
    path = item if isinstance(item, str) else (item or {}).get("value") if isinstance(item, dict) else None
    if path and str(path).endswith(".glb"):
        shutil.copy(path, out)
        print("Modelo guardado en", out)
        break
else:
    sys.exit(f"No ha devuelto ningún GLB: {result!r}")
