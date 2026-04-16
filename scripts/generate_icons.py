"""Generate PNG icons for the FactCheck AI Chrome extension."""
import struct
import zlib
import os
import math

def create_png(width, height, pixels):
    """Create a PNG file from RGBA pixel data."""
    def chunk(name, data):
        c = zlib.crc32(name + data) & 0xffffffff
        return struct.pack('>I', len(data)) + name + data + struct.pack('>I', c)

    signature = b'\x89PNG\r\n\x1a\n'
    ihdr = chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))

    raw = b''
    for y in range(height):
        raw += b'\x00'
        for x in range(width):
            r, g, b, a = pixels[y][x]
            raw += bytes([r, g, b, a])

    idat = chunk(b'IDAT', zlib.compress(raw, 9))
    iend = chunk(b'IEND', b'')

    return signature + ihdr + idat + iend


def draw_icon(size):
    """Draw the FactCheck AI icon at the given size."""
    pixels = [[(0, 0, 0, 0)] * size for _ in range(size)]
    cx, cy = size / 2, size / 2
    r = size / 2

    def dist(x, y, px, py):
        return math.sqrt((x - px) ** 2 + (y - py) ** 2)

    def lerp_color(c1, c2, t):
        return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(4))

    # Colors
    bg1 = (26, 115, 232, 255)   # #1a73e8
    bg2 = (13, 71, 161, 255)    # #0d47a1
    white = (255, 255, 255, 255)
    check = (125, 211, 252, 255) # #7dd3fc

    for y in range(size):
        for x in range(size):
            d = dist(x + 0.5, y + 0.5, cx, cy)
            if d > r - 0.5:
                if d > r + 0.5:
                    continue
                alpha = int((r + 0.5 - d) * 255)
            else:
                alpha = 255

            # Gradient background
            t = (y + 0.5) / size
            bg = lerp_color(bg1 + (255,), bg2 + (255,), t)[:3]
            pixels[y][x] = (bg[0], bg[1], bg[2], alpha)

    # Draw magnifying glass circle
    lens_cx = size * 0.44
    lens_cy = size * 0.42
    lens_r = size * 0.25
    stroke = max(1.5, size * 0.07)

    for y in range(size):
        for x in range(size):
            px, py = x + 0.5, y + 0.5
            if pixels[y][x][3] == 0:
                continue
            d = dist(px, py, lens_cx, lens_cy)
            # Ring
            if abs(d - lens_r) < stroke / 2 + 0.5:
                t = max(0.0, min(1.0, (stroke / 2 + 0.5 - abs(d - lens_r))))
                a = int(t * 255)
                if a > pixels[y][x][3]:
                    pixels[y][x] = (255, 255, 255, min(255, a + pixels[y][x][3] // 4))
                else:
                    pixels[y][x] = blend(pixels[y][x], (*white[:3], a))

    # Draw magnifying glass handle
    h_x1, h_y1 = lens_cx + lens_r * 0.68, lens_cy + lens_r * 0.68
    h_x2, h_y2 = size * 0.82, size * 0.82
    draw_line(pixels, h_x1, h_y1, h_x2, h_y2, white, stroke, size)

    # Draw checkmark inside lens
    s = lens_r * 0.55
    check_pts = [
        (lens_cx - s * 0.6, lens_cy),
        (lens_cx - s * 0.1, lens_cy + s * 0.5),
        (lens_cx + s * 0.7, lens_cy - s * 0.6),
    ]
    stroke_chk = max(1.0, size * 0.05)
    draw_polyline(pixels, check_pts, check, stroke_chk, size)

    return pixels


def blend(dst, src):
    sa = src[3] / 255.0
    da = dst[3] / 255.0
    out_a = sa + da * (1 - sa)
    if out_a == 0:
        return (0, 0, 0, 0)
    r = int((src[0] * sa + dst[0] * da * (1 - sa)) / out_a)
    g = int((src[1] * sa + dst[1] * da * (1 - sa)) / out_a)
    b = int((src[2] * sa + dst[2] * da * (1 - sa)) / out_a)
    return (r, g, b, int(out_a * 255))


def draw_line(pixels, x1, y1, x2, y2, color, width, size):
    steps = int(max(abs(x2 - x1), abs(y2 - y1)) * 3)
    if steps == 0:
        return
    for i in range(steps + 1):
        t = i / steps
        px = x1 + (x2 - x1) * t
        py = y1 + (y2 - y1) * t
        draw_circle_aa(pixels, px, py, width / 2, color, size)


def draw_polyline(pixels, points, color, width, size):
    for i in range(len(points) - 1):
        draw_line(pixels, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], color, width, size)


def draw_circle_aa(pixels, cx, cy, radius, color, size):
    x0 = max(0, int(cx - radius - 1))
    x1 = min(size - 1, int(cx + radius + 1))
    y0 = max(0, int(cy - radius - 1))
    y1 = min(size - 1, int(cy + radius + 1))
    import math
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            d = math.dist((x + 0.5, y + 0.5), (cx, cy))
            if d < radius + 0.5:
                alpha = int(min(1.0, radius + 0.5 - d) * color[3])
                src = (*color[:3], alpha)
                pixels[y][x] = blend(pixels[y][x], src)


def save_icon(size, path):
    pixels = draw_icon(size)
    data = create_png(size, size, pixels)
    with open(path, 'wb') as f:
        f.write(data)
    print(f'Created {path} ({size}x{size})')


if __name__ == '__main__':
    os.makedirs('icons', exist_ok=True)
    save_icon(16, 'icons/icon16.png')
    save_icon(48, 'icons/icon48.png')
    save_icon(128, 'icons/icon128.png')
    print('Icons generated successfully!')
