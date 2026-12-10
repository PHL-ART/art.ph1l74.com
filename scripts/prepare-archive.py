"""Prepare selected archive posts and verified media for the import CLI."""

import argparse
import hashlib
import html
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile


EMOJI = re.compile(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\u200D\uFE0E\uFE0F\u20E3]")
KEYCAP = re.compile(r"[0-9#*]\ufe0f?\u20e3")
MARKER = re.compile(r"^\s*(?:[0-9#*]\ufe0f?\u20e3|[\U0001F000-\U0001FAFF\u2600-\u27BF]\ufe0f?)\s+")
MARKUP = {"bold": "strong", "italic": "em", "strikethrough": "s", "underline": "u", "code": "code"}
HASHTAG = re.compile(r"(?<!\w)#[\w]+(?:@[\w]+)?")
SENTENCE_END = re.compile(r"[.!?…]+[»”\"]*(?=\s|$)")
TELEGRAM_TITLES = {
    72: "Весна в Калининграде и области",
    183: "Об улице Вучетича",
    187: "Как я смотрю кино",
    215: "Цели на 2022 год",
    217: "Дзюнъя Ватанабэ и Jamiroquai",
    220: "Что посмотреть из номинантов на «Оскар»",
    221: "Почему Данте — Алигьери",
    223: "Музыкальные релизы друзей",
    257: "Аксессуары для Fuji",
    277: "О новом альбоме filatique",
    279: "Раушенберг и Кейдж",
    332: "Как изменился район «Динамо»",
    358: "Выступление Оулавюра Арнальдса",
    435: "Итоги 2023 года",
    472: "Анатолийский рок на виниле",
    586: "В Европейском зале Пушкинского музея",
    627: "О фотографе Соле Лейторе",
    709: "Год интеллектуальных игр",
    751: "Возвращение Би Ганя",
    1027: "«Вращающиеся ворота»",
    1093: "Памяти Николая Комягина",
    1245: "Архип Куинджи. «Пейзаж. Степь»",
    1246: "Запускаю свои сайты",
    1247: "Памяти Димы Джаста",
    1251: "Поездка в Японию",
}


def json_file(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def clean(value):
    return EMOJI.sub("", KEYCAP.sub("", value))


def title_line(value):
    return " ".join(HASHTAG.sub("", clean(value)).split()).strip(" \t:;–—,")


def telegram_title(messages, published):
    for message in messages:
        if message["id"] in TELEGRAM_TITLES:
            return TELEGRAM_TITLES[message["id"]]
        text = "".join(
            " " if entity["type"] in {"hashtag", "custom_emoji", "link"} else entity["text"]
            for entity in message.get("text_entities", [])
        )
        for line in text.splitlines():
            candidate = title_line(line)
            if not any(char.isalpha() for char in candidate):
                continue
            for end in SENTENCE_END.finditer(candidate):
                if end.group() == "." and re.search(r"(?:\b[гул]|\bим|\bрис|\bстр)\.$", candidate[:end.end()], re.I):
                    continue
                candidate = candidate[:end.end()]
                break
            if len(candidate) > 85:
                candidate = candidate[:86].rsplit(" ", 1)[0].rstrip(" ,;:–—") + "…"
            return candidate.rstrip(".") if not candidate.endswith("...") else candidate
    return f"Публикация {published[:10]}"


def anchor(label, url):
    target = urlsplit(url)
    if target.scheme not in {"https", "http"} or not target.hostname or target.username or target.password:
        return html.escape(label)
    return f'<a href="{html.escape(url, quote=True)}">{html.escape(label)}</a>'


def telegram_html(message):
    # Keep line boundaries and inline formatting before deciding whether consecutive
    # emoji-prefixed lines are list items or a standalone rubric.
    lines = [[]]
    for entity in message.get("text_entities", []):
        pieces = entity["text"].split("\n")
        for index, piece in enumerate(pieces):
            if index:
                lines.append([])
            if entity["type"] != "hashtag":
                lines[-1].append((piece, entity))

    rendered = []
    list_items = []

    for spans in lines:
        raw = "".join(piece for piece, _ in spans)
        parts = []
        is_quote = any(entity["type"] == "blockquote" for _, entity in spans)
        for piece, entity in spans:
            kind = entity["type"]
            if kind == "custom_emoji":
                continue
            value = clean(piece)
            escaped = html.escape(value)
            if kind in {"link", "text_link"}:
                parts.append(anchor(value, entity.get("href", piece)))
            elif kind in MARKUP:
                tag = MARKUP[kind]
                parts.append(f"<{tag}>{escaped}</{tag}>")
            else:
                parts.append(escaped)
        line = "".join(parts).strip()
        first = next((entity for piece, entity in spans if piece.strip()), None)
        marker = MARKER.match(raw) or (first and first["type"] == "custom_emoji")
        # A single decorated heading is not a list. A run of markers is.
        rendered.append((line, bool(marker) and bool(line), is_quote))

    result = []
    index = 0
    while index < len(rendered):
        line, marked, quote = rendered[index]
        if marked and (list_items or (index + 1 < len(rendered) and rendered[index + 1][1])):
            list_items.append(line)
        else:
            if list_items:
                result.append("<ul>" + "".join(f"<li>{item}</li>" for item in list_items) + "</ul>")
                list_items.clear()
            if line:
                result.append(f"<blockquote><p>{line}</p></blockquote>" if quote else f"<p>{line}</p>")
        index += 1
    if list_items:
        result.append("<ul>" + "".join(f"<li>{item}</li>" for item in list_items) + "</ul>")
    return "".join(result)


def iso_instant(value):
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError(f"Дата без часового пояса: {value}")
    return parsed.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def telegram_date(message):
    return datetime.fromtimestamp(int(message["date_unixtime"]), timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def media_type(data):
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg", "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png", "image/png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif", "image/gif"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "webp", "image/webp"
    raise ValueError("Неподдерживаемый тип изображения")


def stage_image(file, data, assets):
    digest = hashlib.sha256(data).hexdigest()
    if digest != file["sha256"] or len(data) != file["bytes"]:
        raise ValueError(f"Файл изменился после сверки: {file['path']}")
    extension, mime = media_type(data)
    filename = f"{digest}.{extension}"
    target = assets / filename
    if target.exists():
        if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Конфликт подготовленного файла: {filename}")
    else:
        with target.open("xb") as output:
            output.write(data)
    return {"key": f"media/archive/{filename}", "file": filename, "sha256": digest, "contentType": mime,
            "size": len(data), "filename": Path(file["path"]).name}


def image_block(asset, caption=None, alt=None):
    return {"type": "image", "key": asset["key"], **({"alt": alt} if alt else {}), **({"caption": caption} if caption else {})}


def medium_blocks(article, photos, embed_links):
    blocks, items = [], []
    links_by_index = {item["block_index"]: item["urls"] for item in embed_links}
    for index, block in enumerate(article["blocks"]):
        kind = block["type"]
        if kind == "li":
            items.append(block["html"])
            continue
        if items:
            blocks.append({"type": "text", "html": "<ul>" + "".join(items) + "</ul>"})
            items.clear()
        if kind == "image":
            blocks.append(image_block(photos[block["path"]], block.get("caption"), block.get("alt")))
        elif kind in {"h2", "h3"}:
            blocks.append({"type": "heading", "level": int(kind[1]), "text": block["text"]})
        elif kind in {"p", "pre", "blockquote"}:
            blocks.append({"type": "text", "html": block["html"]})
        elif kind == "embed_review" and index in links_by_index:
            blocks.append({"type": "text", "html": "".join(f"<p>{anchor(url, url)}</p>" for url in links_by_index[index])})
        else:
            raise ValueError(f"Неподдерживаемый блок Medium: {kind} ({article['source_id']})")
    if items:
        blocks.append({"type": "text", "html": "<ul>" + "".join(items) + "</ul>"})
    return blocks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, required=True)
    parser.add_argument("--telegram", type=Path, required=True, help="Путь к result.json")
    parser.add_argument("--medium", type=Path, required=True, help="Путь к ZIP с Medium")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--select", nargs="+", required=True, help="ID вида telegram:68 или medium:6aaffb033bd8")
    args = parser.parse_args()
    root = args.telegram.resolve().parent
    messages = {message["id"]: message for message in json_file(args.telegram)["messages"]}
    selected = set(args.select)
    catalog = [row for row in json_file(args.catalog) if f'{row["source"]}:{row["id"]}' in selected]
    if len(catalog) != len(selected) or any(row["action"] != "create" for row in catalog):
        raise ValueError("Выберите только найденные записи со статусом create")
    assets = args.output / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    posts = []
    with ZipFile(args.medium) as zipped:
        articles = {article["source_id"]: article for article in json.loads(zipped.read("articles.json"))}
        for row in catalog:
            photos = {}
            for file in row["files"]:
                if row["source"] == "telegram":
                    path = (root / file["path"]).resolve()
                    if not path.is_relative_to(root):
                        raise ValueError(f"Путь за пределами экспорта: {file['path']}")
                    data = path.read_bytes()
                else:
                    data = zipped.read(file["path"])
                photos[file["path"]] = stage_image(file, data, assets)
            if row["source"] == "telegram":
                ids = row["source_message_ids"]
                published = telegram_date(messages[row["id"]])
                if published != iso_instant(row["date"]):
                    raise ValueError(f"Дата каталога расходится с Telegram: {row['id']}")
                text = "".join(telegram_html(messages[key]) for key in ids)
                blocks = [{"type": "text", "html": text}] if text else []
                blocks.extend(image_block(photos[file["path"]]) for file in row["files"])
                for link in row.get("editorial_links", []):
                    blocks.append({"type": "text", "html": f"<p>{anchor(link['label'], link['url'])}</p>"})
                if row.get("video_annotation"):
                    blocks.append({"type": "text", "html": f"<p>{html.escape(row['video_annotation']['text'])}</p>"})
                links = [{"slug": "telegram", "name": "Telegram", "id": str(min(ids)), "url": row["telegram_url_candidate"]}]
                title = telegram_title([messages[key] for key in ids], published)
            else:
                article = articles[row["id"]]
                published = iso_instant(article["published_at"])
                blocks = medium_blocks(article, photos, row.get("embed_links", []))
                links = [{"slug": "medium", "name": "Medium", "id": row["id"], "url": row["url"]}]
                ids = row.get("telegram_message_ids", [])
                if ids:
                    links.append({"slug": "telegram", "name": "Telegram", "id": str(min(ids)), "url": row["telegram_url_candidate"]})
                title = title_line(article["title"]) or f"Публикация {published[:10]}"
            posts.append({
                "source": row["source"], "sourceId": str(row["id"]), "publishedAt": published,
                "title": title, "categories": row["categories"], "tags": row["tags"], "links": links,
                "media": list(photos.values()), "blocks": blocks, "telegramMessageIds": ids,
                **({"telegramPublishedAt": telegram_date(messages[row["telegram_id"]])} if row.get("telegram_id") in messages else {}),
            })
    manifest = args.output / "manifest.json"
    manifest.write_text(json.dumps({"posts": posts}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared {len(posts)} posts: {manifest}")


if __name__ == "__main__":
    main()
