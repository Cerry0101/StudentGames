import base64
import io
import re
import sys
from pathlib import Path
from zipfile import ZipFile

MAX_EXPANDED = 96 * 1024 * 1024
MAX_FILES = 2500
ASSET_SUFFIXES = {
    '.js', '.mjs', '.css', '.json', '.wasm', '.bin', '.data',
    '.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.ico',
    '.webm', '.mp4', '.ogg', '.oga', '.opus', '.m4a', '.mp3', '.wav', '.aac',
    '.woff', '.woff2', '.ttf', '.otf', '.txt', '.webmanifest', '.csv', '.map',
}


def extract(destination):
    archive = base64.b64decode(sys.stdin.buffer.read(), validate=True)
    with ZipFile(io.BytesIO(archive)) as bundle:
        entries = [entry for entry in bundle.infolist() if not entry.is_dir()]
        if len(entries) > MAX_FILES or sum(entry.file_size for entry in entries) > MAX_EXPANDED:
            raise ValueError('O conteúdo descompactado excede o limite.')
        paths = {}
        for entry in entries:
            parts = entry.filename.split('/')
            if any(part in {'', '.', '..'} or not re.fullmatch(r"[\w .-]+", part) or part.endswith((' ', '.')) for part in parts):
                raise ValueError('O ZIP contém um caminho inválido.')
            if entry.filename.lower() in paths:
                raise ValueError('O ZIP contém arquivos duplicados.')
            paths[entry.filename.lower()] = entry
        index = paths.get('index.html')
        if not index or index.file_size > 1024 * 1024:
            raise ValueError('O index.html precisa estar na raiz do ZIP.')
        html = bundle.read(index).decode('utf-8-sig')
        if not html.strip():
            raise ValueError('O index.html está vazio.')

        for entry in entries:
            if entry is index:
                continue
            target = destination.joinpath(*entry.filename.split('/'))
            if target.suffix.lower() not in ASSET_SUFFIXES:
                raise ValueError('Tipo de arquivo não suportado: ' + entry.filename)
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(bundle.read(entry))
        sys.stdout.buffer.write(html.encode('utf-8'))


if __name__ == '__main__':
    try:
        extract(Path(sys.argv[1]).resolve())
    except Exception as error:
        sys.stderr.buffer.write(str(error).encode('utf-8'))
        sys.exit(1)
