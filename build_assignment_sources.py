"""Package explicitly selected local assignment documents without changing originals."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import xml.etree.ElementTree as ET
import zipfile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--originals', nargs=3, type=Path, required=True)
    parser.add_argument('--historical-solutions', nargs=3, type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parent)
    arguments = parser.parse_args()
    root = arguments.output.resolve()
    directory = root / 'assignments' / 'materials'
    directory.mkdir(parents=True, exist_ok=True)
    assignments = {}
    namespace = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    for number, (original, solution) in enumerate(zip(arguments.originals, arguments.historical_solutions), 1):
        with zipfile.ZipFile(original) as archive:
            document = ET.fromstring(archive.read('word/document.xml'))
        paragraphs = [''.join(element.text or '' for element in paragraph.iter() if element.tag.endswith('}t')) for paragraph in document.findall('.//w:p', namespace)]
        questions = {}
        current = None
        for paragraph in paragraphs:
            match = re.match(r'^\s*(\d+)\.\s+', paragraph)
            if match:
                current = int(match.group(1))
                questions[current] = []
            if current is not None:
                questions[current].append(paragraph)
        expected = {1: 6, 2: 10, 3: 5}[number]
        if set(questions) != set(range(1, expected + 1)):
            raise ValueError(f'Assignment {number}: unexpected original question numbering')
        entry = {'questions': {key: '\n'.join(value).strip() for key, value in questions.items()}, 'requestedSolutionsPresent': False}
        for source, prefix, extension in [(original, 'original', '.docx'), (solution, 'historical-solution', '.pdf')]:
            target = directory / f'assignment-{number}-{prefix}{extension}'
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() != digest:
                raise FileExistsError(f'Refusing to overwrite different material: {target.name}')
            shutil.copy2(source, target)
            if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
                raise ValueError('Copy checksum mismatch')
            field = 'original' if prefix == 'original' else 'solution'
            entry[f'{field}Name'] = source.name
            entry[f'{field}Url'] = target.relative_to(root).as_posix()
            entry[f'{field}Sha256'] = digest
        assignments[number] = entry
    payload = {'version': 1, 'assignments': assignments}
    (root / 'assignment-sources.js').write_text('window.ASSIGNMENT_SOURCES = ' + json.dumps(payload, ensure_ascii=False, indent=2) + ';\n')
    (root / 'assignments' / 'manifest.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n')
    print('Packaged 3 originals and 3 historical solution PDFs; SHA256 verified. Requested Solutions PDFs still missing.')


if __name__ == '__main__':
    main()
