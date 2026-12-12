"""Genera el modelo 3D del trofeo a partir de una imagen con TRELLIS o TRELLIS.2 (Microsoft,
licencia MIT) usando sus demos gratuitas de Hugging Face.

Uso:
    pip install gradio_client
    python scripts/generate_trophy.py legacy/Recursos/OhanaTrofeo.png salida.glb [--seed 7] [--v2]
    node scripts/build-trophy.mjs salida.glb      # optimiza y lo deja en public/models/trofeo.glb

  --v2           usa TRELLIS.2 (más detalle y mejores proporciones)
  --steps 12     pasos de muestreo (más = forma más limpia, gasta más cuota)
  --simplify 0.9 solo TRELLIS: de 0.9 (más detalle) a 0.98

Sin cuenta, las demos dan unos pocos minutos de GPU al día (compartidos entre todas). Con una cuenta
gratuita de Hugging Face se puede poner su token en la variable HF_TOKEN para tener más cuota.
"""
import argparse
import os
import shutil
import sys

from gradio_client import Client, handle_file

ap = argparse.ArgumentParser()
ap.add_argument("image")
ap.add_argument("out")
ap.add_argument("--seed", type=int, default=7)
ap.add_argument("--steps", type=int, default=12)
ap.add_argument("--simplify", type=float, default=0.9)
ap.add_argument("--v2", action="store_true")
ap.add_argument("--res", default="1024", choices=["512", "1024", "1536"])
a = ap.parse_args()

token = os.environ.get("HF_TOKEN")
space = "microsoft/TRELLIS.2" if a.v2 else "trellis-community/TRELLIS"
try:  # gradio_client 2.x llama "token" a lo que antes era "hf_token"
    client = Client(space, token=token, verbose=False)
except TypeError:
    client = Client(space, hf_token=token, verbose=False)
client.predict(api_name="/start_session")

if a.v2:
    image = client.predict(input=handle_file(a.image), api_name="/preprocess_image")
    path = image.get("path") if isinstance(image, dict) else image
    result = client.predict(
        image=handle_file(path),
        seed=a.seed,
        resolution=a.res,
        ss_guidance_strength=7.5,
        ss_guidance_rescale=0.7,
        ss_sampling_steps=a.steps,
        ss_rescale_t=5.0,
        shape_slat_guidance_strength=7.5,
        shape_slat_guidance_rescale=0.5,
        shape_slat_sampling_steps=a.steps,
        shape_slat_rescale_t=3.0,
        tex_slat_guidance_strength=1.0,
        tex_slat_guidance_rescale=0.0,
        tex_slat_sampling_steps=a.steps,
        tex_slat_rescale_t=3.0,
        decimation_target=300000,
        texture_size=1024,
        api_name="/generate_glb",
    )
else:
    result = client.predict(
        image=handle_file(a.image),
        multiimages=[],
        seed=a.seed,
        ss_guidance_strength=7.5,
        ss_sampling_steps=a.steps,
        slat_guidance_strength=3.0,
        slat_sampling_steps=a.steps,
        multiimage_algo="stochastic",
        mesh_simplify=a.simplify,
        texture_size=1024,
        api_name="/generate_and_extract_glb",
    )

items = result if isinstance(result, (list, tuple)) else [result]
for item in items:
    path = item if isinstance(item, str) else (item or {}).get("value") if isinstance(item, dict) else None
    if path and str(path).endswith(".glb"):
        shutil.copy(path, a.out)
        print("Modelo guardado en", a.out)
        break
else:
    sys.exit(f"No ha devuelto ningún GLB: {result!r}")
