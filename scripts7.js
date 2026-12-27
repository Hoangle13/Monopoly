


    /********************************************************************
     * 7. THREE.JS 40-TILE BOARD SCENE
     ********************************************************************/
    let scene, camera, renderer, raycaster, mouse;
    let boardGroup, ferrisWheelGroup, balloonMesh;
    let diceMeshes = [];
    let tokenGroups = [];
    let tileMeshes = [];
    let houseMeshesByTile = {};

    let previewScene, previewCamera, previewRenderer, previewModelGroup;
    let isDraggingPreview = false;
    let previewPrevX = 0;

    let camTheta = Math.PI * 0.22;
    let camPhi = 0.72;
    let camRadius = 45;
    let camTarget = new THREE.Vector3(0, 1.2, 0);
    let isDraggingCamera = false;
    let prevPointer = { x: 0, y: 0 };
    let pointerDownPos = { x: 0, y: 0 };

    const CELL_SIZE = 3.15;
    const HALF_SPAN = 5 * CELL_SIZE;

    function getTilePosition(index) {
      const i = ((index % NUM_TILES) + NUM_TILES) % NUM_TILES;
      const side = Math.floor(i / 10);
      const offset = i % 10;
      const step = -HALF_SPAN + offset * CELL_SIZE;
      if (side === 0) return { x: HALF_SPAN, z: step, rotY: Math.PI / 2, side: 0 };
      if (side === 1) return { x: HALF_SPAN - offset * CELL_SIZE, z: HALF_SPAN, rotY: 0, side: 1 };
      if (side === 2) return { x: -HALF_SPAN, z: HALF_SPAN - offset * CELL_SIZE, rotY: -Math.PI / 2, side: 2 };
      return { x: -HALF_SPAN + offset * CELL_SIZE, z: -HALF_SPAN, rotY: Math.PI, side: 3 };
    }

    function drawArgyleDiamondPattern(ctx, x, y, w, h, baseColor, lightColor, darkColor, step = 46) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = baseColor;
      ctx.fillRect(x, y, w, h);

      const half = step / 2;
      for (let row = -1; row <= Math.ceil(h / half) + 1; row++) {
        for (let col = -1; col <= Math.ceil(w / step) + 1; col++) {
          const cx = x + col * step + (row % 2 === 0 ? 0 : half);
          const cy = y + row * half;
          ctx.fillStyle = ((row + col) % 2 === 0) ? lightColor : darkColor;
          ctx.beginPath();
          ctx.moveTo(cx, cy - half * 0.72);
          ctx.lineTo(cx + half * 0.72, cy);
          ctx.lineTo(cx, cy + half * 0.72);
          ctx.lineTo(cx - half * 0.72, cy);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawStripedColorHeader(ctx, x, y, w, h, c1, c2, stripeCount = 7) {
      const sw = w / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = (i % 2 === 0) ? c1 : c2;
        ctx.fillRect(x + i * sw, y, Math.ceil(sw) + 0.5, h);
      }
      ctx.strokeStyle = '#3370b7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + w, y);
      ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h);
      ctx.stroke();
    }

    function drawWrappedTileTitle(ctx, text, cx, topY, maxW, maxLines, fontSize, color) {
      const upper = String(text || '').toUpperCase();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let size = fontSize;
      let lines = [];
      while (size >= 20) {
        ctx.font = `900 ${size}px Inter, sans-serif`;
        const words = upper.split(/\s+/);
        lines = [];
        let cur = '';
        for (const word of words) {
          const test = cur ? `${cur} ${word}` : word;
          if (ctx.measureText(test).width <= maxW) {
            cur = test;
          } else {
            if (cur) lines.push(cur);
            cur = word;
          }
        }
        if (cur) lines.push(cur);
        if (lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxW + 4)) {
          break;
        }
        size -= 2;
      }

      const lineH = size * 1.14;
      const totalH = lines.length * lineH;
      const startY = topY + (lineH * 0.5) - (lines.length === 1 ? 0 : (totalH - lineH) * 0.25);
      lines.forEach((line, idx) => {
        ctx.fillText(line, cx, startY + idx * lineH);
      });
      return startY + (lines.length - 1) * lineH + lineH * 0.55;
    }

    function createArtCanvasTexture(dataUri, size, drawPostOverlay) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      if (typeof drawPostOverlay === 'function') drawPostOverlay(ctx, size);

      const texture = new THREE.CanvasTexture(canvas);
      texture.anisotropy = 4;

      if (dataUri) {
        const img = new Image();
        img.onload = () => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, size, size);
          const pad = Math.round(size * 0.02);
          ctx.save();
          ctx.filter = 'saturate(1.18) contrast(1.03) brightness(1.02)';
          ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
          ctx.restore();
          if (typeof drawPostOverlay === 'function') drawPostOverlay(ctx, size);
          texture.needsUpdate = true;
        };
        img.src = dataUri;
      }
      return texture;
    }

    function createOfficialBoardFrameTexture() {
      const S = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = S;
      canvas.height = S;
      const ctx = canvas.getContext('2d');

      // Nền trắng tinh khiết theo thiết kế chính thức
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, S, S);

      // Viền ruy-băng 3 màu VKU (Đỏ #e32228 - Vàng #fece15 - Xanh dương #3868b2) dạng mũi tên chevron quanh 4 cạnh
      const bw = 30;
      function drawChevronEdge(length) {
        const segBlueL = length * 0.10;
        const segRedEnd = length * 0.69;
        const segYellowEnd = length * 0.89;
        const notch = bw * 0.62;
        const gap = 12;

        // Đoạn Xanh dương trái (góc)
        ctx.fillStyle = '#2d6fd6';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(segBlueL, 0);
        ctx.lineTo(segBlueL - notch, bw / 2);
        ctx.lineTo(segBlueL, bw);
        ctx.lineTo(0, bw);
        ctx.closePath();
        ctx.fill();

        // Đoạn Đỏ dài chính giữa
        ctx.fillStyle = '#ef262d';
        ctx.beginPath();
        ctx.moveTo(segBlueL + gap, 0);
        ctx.lineTo(segRedEnd, 0);
        ctx.lineTo(segRedEnd + notch, bw / 2);
        ctx.lineTo(segRedEnd, bw);
        ctx.lineTo(segBlueL + gap, bw);
        ctx.lineTo(segBlueL + gap - notch, bw / 2);
        ctx.closePath();
        ctx.fill();

        // Đoạn Vàng
        ctx.fillStyle = '#ffd61f';
        ctx.beginPath();
        ctx.moveTo(segRedEnd + gap, 0);
        ctx.lineTo(segYellowEnd, 0);
        ctx.lineTo(segYellowEnd + notch, bw / 2);
        ctx.lineTo(segYellowEnd, bw);
        ctx.lineTo(segRedEnd + gap, bw);
        ctx.lineTo(segRedEnd + gap + notch, bw / 2);
        ctx.closePath();
        ctx.fill();

        // Đoạn Xanh dương phải (góc)
        ctx.fillStyle = '#2d6fd6';
        ctx.beginPath();
        ctx.moveTo(segYellowEnd + gap, 0);
        ctx.lineTo(length, 0);
        ctx.lineTo(length, bw);
        ctx.lineTo(segYellowEnd + gap, bw);
        ctx.lineTo(segYellowEnd + gap + notch, bw / 2);
        ctx.closePath();
        ctx.fill();
      }

      // Vẽ đủ 4 cạnh đối xứng vòng quanh bàn cờ
      for (let side = 0; side < 4; side++) {
        ctx.save();
        ctx.translate(S / 2, S / 2);
        ctx.rotate((side * Math.PI) / 2);
        ctx.translate(-S / 2, -S / 2);
        drawChevronEdge(S);
        ctx.restore();
      }

      // Khung viền xanh VKU mảnh ôm sát viền ngoài dãy 40 ô
      ctx.strokeStyle = '#3370b7';
      ctx.lineWidth = 6;
      ctx.strokeRect(56, 56, S - 112, S - 112);

      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = 4;
      return tex;
    }

    function createTileCanvasTexture(tile) {
      const ART = window.VKU_BOARD_ART || {};

      // 3 ô góc đặc biệt dùng trực tiếp artwork chính thức từ Bàn cờ.png (đã xoay đúng hướng 3D)
      if (tile.type === 'go' && ART.CORNER_GO) {
        return createArtCanvasTexture(ART.CORNER_GO, 512, (ctx, S) => {
          ctx.strokeStyle = '#3370b7';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, 6, S - 12, S - 12);
          // Nhãn nhỏ +$200 gọn ở góc trên-phải
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.roundRect(S - 138, 18, 118, 42, 12);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 24px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+$200', S - 79, 40);
        });
      }
      if (tile.type === 'park' && ART.CORNER_PARK) {
        return createArtCanvasTexture(ART.CORNER_PARK, 512, (ctx, S) => {
          ctx.strokeStyle = '#3370b7';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, 6, S - 12, S - 12);
        });
      }
      if (tile.type === 'gotojail' && ART.CORNER_FAIL) {
        return createArtCanvasTexture(ART.CORNER_FAIL, 512, (ctx, S) => {
          ctx.strokeStyle = '#3370b7';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, 6, S - 12, S - 12);
        });
      }

      const S = 512;
      const canvas = document.createElement('canvas');
      canvas.width = S;
      canvas.height = S;
      const ctx = canvas.getContext('2d');

      // Nền trắng tinh khiết theo thiết kế bàn cờ chính thức
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, S, S);

      if (tile.type === 'jail_corner') {
        // Ô HỌC LẠI (#10): Khung chữ L xanh VKU (#3966b0) có chữ "HỌC LẠI" trắng ở 2 cạnh ngoài + sàn lớp học sạch bên trong cho mô hình 3D Phòng Học Lại
        ctx.fillStyle = '#3966b0';
        ctx.fillRect(0, 0, S, S);

        // Sàn gỗ lớp học ở góc trong phía trên-phải (khớp 100% vị trí studyRoomGroup 3D!)
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(104, 10, 398, 390);
        ctx.fillStyle = '#ebd0aa';
        ctx.fillRect(114, 20, 378, 370);
        ctx.strokeStyle = '#d4b082';
        ctx.lineWidth = 2.5;
        for (let py = 48; py < 390; py += 28) {
          ctx.beginPath(); ctx.moveTo(114, py); ctx.lineTo(492, py); ctx.stroke();
        }
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 6;
        ctx.strokeRect(104, 10, 398, 390);

        // Chữ HỌC LẠI trắng đậm dọc hành lang trái & ngang hành lang đáy giống thiết kế chính thức
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 44px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('HỌC LẠI', 302, 456);

        ctx.save();
        ctx.translate(54, 210);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('HỌC LẠI', 0, 0);
        ctx.restore();
      } else if (tile.type === 'chest') {
        // Ô KHÍ VẬN: Họa tiết quả trám đỏ tươi + Đồng xu vàng "$" + chữ vàng "KHÍ VẬN"
        drawArgyleDiamondPattern(ctx, 8, 8, S - 16, S - 16, '#ea2830', '#f74c52', '#cc1b22', 76);

        // Đồng xu vàng có viền tối sắc nét ở nửa trên
        const cx = S / 2, cy = 200, r = 108;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fdb74a';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e09926';
        ctx.beginPath(); ctx.arc(cx, cy, r - 18, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fddd9e';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(cx, cy, r - 18, 0, Math.PI * 2); ctx.stroke();

        ctx.fillStyle = '#fdb74a';
        ctx.strokeStyle = '#8a5209';
        ctx.lineWidth = 6;
        ctx.font = '900 116px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('$', cx, cy + 6);
        ctx.fillText('$', cx, cy + 6);

        // Chữ KHÍ VẬN vàng rực có viền tối
        ctx.font = '900 66px Inter, sans-serif';
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#7f1d1d';
        ctx.strokeText('KHÍ VẬN', S / 2, 405);
        ctx.fillStyle = '#fece15';
        ctx.fillText('KHÍ VẬN', S / 2, 405);
      } else if (tile.type === 'chance') {
        // Ô CƠ HỘI: Họa tiết quả trám xanh VKU tươi + dấu "?" vàng to bản viền đậm + chữ vàng "CƠ HỘI"
        drawArgyleDiamondPattern(ctx, 8, 8, S - 16, S - 16, '#2878c8', '#3e94e6', '#1c5fa3', 76);

        ctx.save();
        ctx.translate(S / 2, 204);
        ctx.rotate(-0.08);
        ctx.font = '900 248px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 22;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1e293b';
        ctx.strokeText('?', 0, 8);
        ctx.fillStyle = '#fece15';
        ctx.fillText('?', 0, 8);
        ctx.restore();

        ctx.font = '900 66px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#0f294a';
        ctx.strokeText('CƠ HỘI', S / 2, 408);
        ctx.fillStyle = '#fece15';
        ctx.fillText('CƠ HỘI', S / 2, 408);
      } else if (tile.type === 'tax') {
        // Ô NỘP HỌC PHÍ (#4) & ĐÓNG BẢO HIỂM Y TẾ (#38): Nền quả trám vàng tươi theo thiết kế + giữ nguyên giá tiền cũ
        drawArgyleDiamondPattern(ctx, 8, 8, S - 16, S - 16, '#ffd61f', '#ffe85c', '#ebb900', 74);

        if (tile.id === 4) {
          // Cọc tiền giấy màu xanh lá giống thiết kế Nộp Học Phí
          ctx.save();
          ctx.translate(S / 2, 168);
          for (let layer = 2; layer >= 0; layer--) {
            const oy = layer * 18;
            ctx.fillStyle = layer === 0 ? '#86bf68' : '#5e9644';
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.roundRect(-118, -42 + oy, 236, 94, 12);
            ctx.fill();
            ctx.stroke();
          }
          // Dây đai giấy trắng ở giữa cọc tiền
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 6;
          ctx.fillRect(-30, -42, 60, 130);
          ctx.strokeRect(-30, -42, 60, 130);
          ctx.fillStyle = '#15803d';
          ctx.font = '900 48px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', 0, 14);
          ctx.restore();

          drawWrappedTileTitle(ctx, 'NỘP HỌC PHÍ', S / 2, 344, 440, 2, 46, '#1e4b9e');
        } else {
          // Khiên BẢO HIỂM xanh dương - vàng giống thiết kế Đóng Bảo Hiểm Y Tế
          ctx.save();
          ctx.translate(S / 2, 166);
          ctx.beginPath();
          ctx.moveTo(0, -108);
          ctx.lineTo(96, -74);
          ctx.lineTo(84, 24);
          ctx.quadraticCurveTo(64, 88, 0, 114);
          ctx.quadraticCurveTo(-64, 88, -84, 24);
          ctx.lineTo(-96, -74);
          ctx.closePath();
          ctx.fillStyle = '#2563eb';
          ctx.fill();
          ctx.lineWidth = 10;
          ctx.strokeStyle = '#1e293b';
          ctx.stroke();

          // Viền vàng bên trong khiên
          ctx.beginPath();
          ctx.moveTo(0, -90);
          ctx.lineTo(78, -60);
          ctx.lineTo(68, 18);
          ctx.quadraticCurveTo(52, 72, 0, 94);
          ctx.quadraticCurveTo(-52, 72, -68, 18);
          ctx.lineTo(-78, -60);
          ctx.closePath();
          ctx.strokeStyle = '#fece15';
          ctx.lineWidth = 7;
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '900 38px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('BẢO', 0, -16);
          ctx.fillText('HIỂM', 0, 28);
          ctx.restore();

          drawWrappedTileTitle(ctx, 'ĐÓNG BẢO HIỂM Y TẾ', S / 2, 336, 448, 2, 38, '#1e4b9e');
        }

        // Giá tiền nộp thuế giữ nguyên phiên bản cũ (-$200 / -$100)
        ctx.fillStyle = '#db2128';
        ctx.font = '900 50px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('-$' + tile.taxAmount, S / 2, 446);
      } else if (tile.type === 'station' || tile.type === 'utility') {
        // Ô Dịch vụ & Tiện ích (#5, #12, #15, #25, #28, #35): Nền trắng thanh lịch KHÔNG có thanh màu sọc & KHÔNG có ảnh 2D (nhường chỗ cho mô hình 3D!)
        // Đường kẻ mảnh chia vùng trưng bày 3D phía trên và nhãn tên/giá phía trước
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(28, 310);
        ctx.lineTo(S - 28, 310);
        ctx.stroke();

        drawWrappedTileTitle(ctx, tile.name, S / 2, 356, 456, 2, 36, '#1e4b9e');

        // Giá tiền cũ màu đỏ đậm chuẩn thiết kế
        ctx.fillStyle = '#db2128';
        ctx.font = '900 44px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$' + tile.price, S / 2, 458);
      } else {
        // Ô Tài sản (Property): Nền trắng sạch phía trên cho mô hình 3D (xóa ảnh 2D),
        // phía trước gồm Thanh tiêu đề kẻ sọc 2 màu đúng thiết kế Bàn cờ.png + Tên xanh VKU + Giá tiền cũ màu đỏ!
        const stripes = tile.stripeColors || [tile.color, '#e2e8f0'];
        drawStripedColorHeader(ctx, 10, 286, S - 20, 56, stripes[0], stripes[1], 7);

        drawWrappedTileTitle(ctx, tile.name, S / 2, 380, 456, 2, 36, '#1e4b9e');

        ctx.fillStyle = '#db2128';
        ctx.font = '900 44px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$' + tile.price, S / 2, 464);
      }

      // Viền khung xanh VKU sắc nét quanh từng ô theo thiết kế chính thức
      ctx.strokeStyle = '#3370b7';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, S - 10, S - 10);

      // Số thứ tự ô nhỏ gọn ở góc phải dưới để không bị mô hình 3D che khuất
      if (tile.type !== 'jail_corner') {
        ctx.fillStyle = 'rgba(30, 58, 138, 0.84)';
        ctx.beginPath();
        ctx.roundRect(S - 84, S - 46, 68, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = '800 18px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('#' + tile.id, S - 50, S - 31);
      }

      const texture = new THREE.CanvasTexture(canvas);
      texture.anisotropy = 4;
      return texture;
    }

    function createDicePipHTML(val, variant) {
      const pipCoords = {
        1: [[14, 14]],
        2: [[8.5, 8.5], [19.5, 19.5]],
        3: [[8, 8], [14, 14], [20, 20]],
        4: [[8.5, 8.5], [19.5, 8.5], [8.5, 19.5], [19.5, 19.5]],
        5: [[8, 8], [20, 8], [14, 14], [8, 20], [20, 20]],
        6: [[8.5, 7.6], [19.5, 7.6], [8.5, 14], [19.5, 14], [8.5, 20.4], [19.5, 20.4]]
      };
      const coords = pipCoords[val] || pipCoords[1];
      const r = val === 6 ? 2.15 : 2.3;
      const isRed = variant === 'red';
      const isBlue = variant === 'blue';
      const fillBg = isRed ? '#cc1624' : (isBlue ? '#1748c4' : '#ffffff');
      const strokeBg = isRed ? '#7f0a14' : (isBlue ? '#0c2778' : '#334155');
      const pipFill = (isRed || isBlue) ? '#ffffff' : '#0f172a';
      const circles = coords.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${pipFill}"/>`).join('');
      return `<svg viewBox="0 0 28 28" class="w-7 h-7 shrink-0 inline-block align-middle drop-shadow-sm" aria-label="Xúc xắc ${val}"><rect x="1.5" y="1.5" width="25" height="25" rx="6.5" fill="${fillBg}" stroke="${strokeBg}" stroke-width="2.2"/>${circles}</svg>`;
    }

    function createDiceFaceTexture(pipCount, theme = 'red') {
      const S = 256;
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const ctx = c.getContext('2d');

      const isBlue = theme === 'blue';
      // Nền màu ngọc bóng (Đỏ Ruby / Xanh Sapphire) đậm dần ra viền bo góc như xúc xắc thật
      const bgGrad = ctx.createRadialGradient(S * 0.42, S * 0.38, S * 0.08, S * 0.5, S * 0.5, S * 0.72);
      if (isBlue) {
        bgGrad.addColorStop(0, '#2563eb');
        bgGrad.addColorStop(0.55, '#1646be');
        bgGrad.addColorStop(1, '#0b226e');
      } else {
        bgGrad.addColorStop(0, '#e51d2e');
        bgGrad.addColorStop(0.55, '#bd1220');
        bgGrad.addColorStop(1, '#730712');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, S, S);

      // Ánh sáng phản chiếu nhẹ vùng mặt phẳng trung tâm
      const sheen = ctx.createLinearGradient(0, 0, S, S);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, S, S);

      // Chấm trắng sắc nét nằm gọn trong vùng phẳng trung tâm (không bị méo khi bo góc)
      const positions = {
        1: [[128, 128]],
        2: [[82, 82], [174, 174]],
        3: [[78, 78], [128, 128], [178, 178]],
        4: [[82, 82], [174, 82], [82, 174], [174, 174]],
        5: [[80, 80], [176, 80], [128, 128], [80, 176], [176, 176]],
        6: [[82, 74], [174, 74], [82, 128], [174, 128], [82, 182], [174, 182]]
      };
      const pipR = pipCount === 1 ? 26 : (pipCount === 6 ? 19.5 : 21);
      (positions[pipCount] || []).forEach(([x, y]) => {
        // Viền bóng hõm nhẹ quanh lỗ chấm trắng
        ctx.fillStyle = isBlue ? 'rgba(6, 18, 62, 0.55)' : 'rgba(68, 4, 10, 0.55)';
        ctx.beginPath();
        ctx.arc(x, y + 1.5, pipR + 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Chấm trắng sáng nổi bật
        const pipGrad = ctx.createRadialGradient(x - pipR * 0.25, y - pipR * 0.25, pipR * 0.1, x, y, pipR);
        pipGrad.addColorStop(0, '#ffffff');
        pipGrad.addColorStop(0.75, '#f8fafc');
        pipGrad.addColorStop(1, '#dbeafe');
        ctx.fillStyle = pipGrad;
        ctx.beginPath();
        ctx.arc(x, y, pipR, 0, Math.PI * 2);
        ctx.fill();
      });

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    }

    function createRoundedDiceGeometry(size, radius, segments) {
      const geo = new THREE.BoxGeometry(size, size, size, segments, segments, segments);
      const pos = geo.attributes.position;
      const norm = geo.attributes.normal;
      const half = size / 2;
      const inner = half - radius;
      const v = new THREE.Vector3();
      const c = new THREE.Vector3();

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        c.set(
          Math.max(-inner, Math.min(inner, v.x)),
          Math.max(-inner, Math.min(inner, v.y)),
          Math.max(-inner, Math.min(inner, v.z))
        );
        v.sub(c);
        if (v.lengthSq() > 1e-8) {
          v.normalize();
          norm.setXYZ(i, v.x, v.y, v.z);
          pos.setXYZ(i, c.x + v.x * radius, c.y + v.y * radius, c.z + v.z * radius);
        }
      }
      pos.needsUpdate = true;
      norm.needsUpdate = true;
      return geo;
    }

    function createDeckCardTexture(title, bgHex, accentHex, symbol) {
      const W = 512, H = 326;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');

      const isChance = title.indexOf('CƠ HỘI') >= 0;
      const officialSrc = window.VKU_BOARD_ART
        ? (isChance ? window.VKU_BOARD_ART.CARD_BACK_CHANCE : window.VKU_BOARD_ART.CARD_BACK_CHEST)
        : '';

      // Vẽ nền tạm trong lúc ảnh data URI decode (hoặc fallback nếu chưa có ảnh)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      if (isChance) {
        drawArgyleDiamondPattern(ctx, 18, 18, W - 36, H - 36, '#296fad', '#3c85c7', '#1d568c', 52);
      } else {
        drawArgyleDiamondPattern(ctx, 18, 18, W - 36, H - 36, '#db2128', '#ea4349', '#bf181e', 52);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;

      if (officialSrc) {
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, W, H);
          ctx.save();
          ctx.filter = 'saturate(1.16) contrast(1.03) brightness(1.02)';
          ctx.drawImage(img, 0, 0, W, H);
          ctx.restore();
          tex.needsUpdate = true;
        };
        img.src = officialSrc;
      }

      return tex;
    }

    function initThreeScene() {
      const container = document.getElementById('canvas-container');
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xccebf9);
      scene.fog = new THREE.FogExp2(0xccebf9, 0.0042);

      camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 250);
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      // Tắt Real-time Shadow Map (rất nặng GPU mỗi khung hình) -> dùng bóng tiếp xúc siêu nhẹ cho nhân vật để game mượt 60 FPS
      renderer.shadowMap.enabled = false;
      container.appendChild(renderer.domElement);

      raycaster = new THREE.Raycaster();
      mouse = new THREE.Vector2();

      const ambientLight = new THREE.AmbientLight(0xffffff, 0.76);
      scene.add(ambientLight);

      const dirLight = new THREE.DirectionalLight(0xfffbeb, 0.86);
      dirLight.position.set(22, 38, 24);
      dirLight.castShadow = false;
      scene.add(dirLight);

      buildEnvironmentAndBoard();
      // Biên dịch sẵn toàn bộ shader WebGL ngay lúc khởi tạo để khi xoay camera sang hàng khác không bị khựng lần đầu
      try { renderer.compile(scene, camera); } catch (e) {}
      initPreviewTurntable();
      updateCameraTransform();

      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', (e) => {
        isDraggingCamera = true;
        prevPointer = { x: e.clientX, y: e.clientY };
        pointerDownPos = { x: e.clientX, y: e.clientY };
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDraggingCamera) return;
        const dx = e.clientX - prevPointer.x;
        const dy = e.clientY - prevPointer.y;
        prevPointer = { x: e.clientX, y: e.clientY };
        if ((dx * dx + dy * dy) > 1 && typeof window.cancelSmoothCameraGlide === 'function') {
          window.cancelSmoothCameraGlide();
        }
        camTheta -= dx * 0.007;
        camPhi = Math.max(0.28, Math.min(1.28, camPhi - dy * 0.006));
        updateCameraTransform();
      });

      window.addEventListener('pointerup', (e) => {
        if (!isDraggingCamera) return;
        isDraggingCamera = false;
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist < 6) {
          handleCanvasClick(e);
        }
      });

      dom.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (typeof window.cancelSmoothCameraGlide === 'function') {
          window.cancelSmoothCameraGlide();
        }
        state.zoomFactor = Math.max(0.55, Math.min(1.65, state.zoomFactor + (e.deltaY > 0 ? 0.08 : -0.08)));
        updateCameraTransform();
      }, { passive: false });

      function handleSceneViewportResize() {
        if (!camera || !renderer) return;
        const containerEl = document.getElementById('canvas-container');
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round((containerEl && containerEl.clientWidth) || (vv && vv.width) || window.innerWidth));
        const h = Math.max(1, Math.round((containerEl && containerEl.clientHeight) || (vv && vv.height) || window.innerHeight));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (typeof updateCameraTransform === 'function') updateCameraTransform();
        resizePreviewTurntable();
      }
      window.handleSceneViewportResize = handleSceneViewportResize;
      window.addEventListener('resize', handleSceneViewportResize);
      window.addEventListener('orientationchange', () => {
        setTimeout(handleSceneViewportResize, 120);
        setTimeout(handleSceneViewportResize, 380);
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', handleSceneViewportResize);
      }
    }

    function initPreviewTurntable() {
      const box = document.getElementById('char-preview-3d');
      if (!box) return;
      const w = box.clientWidth || 340;
      const h = box.clientHeight || 250;

      previewScene = new THREE.Scene();
      previewCamera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
      previewCamera.position.set(0, 1.55, 4.6);
      previewCamera.lookAt(0, 1.15, 0);

      previewRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      previewRenderer.setSize(w, h);
      previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      box.appendChild(previewRenderer.domElement);

      const amb = new THREE.AmbientLight(0xffffff, 0.85);
      previewScene.add(amb);
      const key = new THREE.DirectionalLight(0xfffbeb, 0.95);
      key.position.set(4, 7, 6);
      previewScene.add(key);

      previewModelGroup = new THREE.Group();
      previewScene.add(previewModelGroup);
      setPreviewCharacterModel(state.previewCharId);

      box.addEventListener('pointerdown', (e) => {
        isDraggingPreview = true;
        previewPrevX = e.clientX;
      });
      window.addEventListener('pointermove', (e) => {
        if (!isDraggingPreview || !previewModelGroup) return;
        const dx = e.clientX - previewPrevX;
        previewPrevX = e.clientX;
        previewModelGroup.rotation.y += dx * 0.015;
      });
      window.addEventListener('pointerup', () => {
        isDraggingPreview = false;
      });
    }

    function resizePreviewTurntable() {
      const box = document.getElementById('char-preview-3d');
      if (!box || !previewRenderer || !previewCamera) return;
      const w = box.clientWidth || 340;
      const h = box.clientHeight || 250;
      previewCamera.aspect = w / h;
      previewCamera.updateProjectionMatrix();
      previewRenderer.setSize(w, h);
    }

    function setPreviewCharacterModel(charId) {
      state.previewCharId = charId;
      const idx = Math.max(0, CHARACTER_ROSTER.findIndex(c => c.id === charId));
      const charInfo = CHARACTER_ROSTER[idx] || CHARACTER_ROSTER[0];
      const imgEl = document.getElementById('preview-2d-img');
      const nameEl = document.getElementById('preview-char-name');
      const indexEl = document.getElementById('preview-char-index');
      if (imgEl) imgEl.src = charInfo.img;
      if (nameEl) nameEl.textContent = charInfo.name;
      if (indexEl) indexEl.textContent = `${idx + 1} / ${CHARACTER_ROSTER.length}`;

      if (!previewModelGroup) return;
      while (previewModelGroup.children.length > 0) {
        previewModelGroup.remove(previewModelGroup.children[0]);
      }
      const model = buildCartoon3DCharacter(charInfo.id, 0xfacc15);
      previewModelGroup.add(model);
      previewModelGroup.rotation.y = 0.25;
      setTimeout(resizePreviewTurntable, 30);
    }

    function buildEnvironmentAndBoard() {
      boardGroup = new THREE.Group();
      scene.add(boardGroup);

      // Bù trừ ánh sáng chuẩn màu 2D + tăng nhẹ độ tươi sáng (không cháy sáng, không bị trầm buồn)
      const BOARD_TRUE_COLOR_COMP = 0xbfbfbf;

      const groundMat = new THREE.MeshLambertMaterial({ color: 0x9bc0d6 });
      const ground = new THREE.Mesh(new THREE.BoxGeometry(180, 1, 180), groundMat);
      ground.position.y = -2.2;
      ground.receiveShadow = true;
      scene.add(ground);

      const parkPad = new THREE.Mesh(
        new THREE.BoxGeometry(48, 0.4, 48),
        new THREE.MeshLambertMaterial({ color: 0x82b0ce })
      );
      parkPad.position.y = -1.5;
      parkPad.receiveShadow = true;
      scene.add(parkPad);

      const platformMat = new THREE.MeshStandardMaterial({ color: 0x264b8c, roughness: 0.65 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.65 });
      const boardSideWhiteMat = new THREE.MeshLambertMaterial({ color: 0xd8dde4 });

      const baseTier1 = new THREE.Mesh(new THREE.BoxGeometry(41.2, 0.9, 41.2), platformMat);
      baseTier1.position.y = -1.0;
      baseTier1.receiveShadow = true;
      boardGroup.add(baseTier1);

      // Tầng mặt bàn cờ chính thức có khung ruy-băng 3 màu VKU (Đỏ - Vàng - Xanh) chuẩn màu 2D không cháy sáng
      const frameTopMat = new THREE.MeshLambertMaterial({
        map: createOfficialBoardFrameTexture(),
        color: BOARD_TRUE_COLOR_COMP
      });
      const baseTier2 = new THREE.Mesh(
        new THREE.BoxGeometry(39.0, 0.8, 39.0),
        [boardSideWhiteMat, boardSideWhiteMat, frameTopMat, boardSideWhiteMat, boardSideWhiteMat, boardSideWhiteMat]
      );
      baseTier2.position.y = -0.32;
      baseTier2.receiveShadow = true;
      boardGroup.add(baseTier2);

      for (let s = 0; s < 4; s++) {
        const stairGroup = new THREE.Group();
        for (let step = 0; step < 5; step++) {
          const stepMesh = new THREE.Mesh(
            new THREE.BoxGeometry(7.6, 0.25, 0.55),
            platformMat
          );
          stepMesh.position.set(0, -1.35 + step * 0.25, 21.9 - step * 0.45);
          stairGroup.add(stepMesh);
        }
        [-3.9, 3.9].forEach(rx => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 2.8), trimMat);
          rail.position.set(rx, -0.65, 20.9);
          rail.rotation.x = 0.42;
          stairGroup.add(rail);
        });
        stairGroup.rotation.y = (s * Math.PI) / 2;
        boardGroup.add(stairGroup);
      }

      // Trung tâm bàn cờ chính thức từ file thiết kế Bàn cờ.png — chuẩn màu 2D 1:1 không bị cháy sáng & vẫn nhận bóng đổ 3D
      const centerArtTex = createArtCanvasTexture(
        window.VKU_BOARD_ART ? window.VKU_BOARD_ART.CENTER : '',
        1024,
        (ctx, S) => {
          ctx.strokeStyle = '#3370b7';
          ctx.lineWidth = 10;
          ctx.strokeRect(5, 5, S - 10, S - 10);
        }
      );
      const centerTopMat = new THREE.MeshLambertMaterial({
        map: centerArtTex,
        color: BOARD_TRUE_COLOR_COMP
      });
      const centerBoard = new THREE.Mesh(
        new THREE.BoxGeometry(28.35, 0.35, 28.35),
        [boardSideWhiteMat, boardSideWhiteMat, centerTopMat, boardSideWhiteMat, boardSideWhiteMat, boardSideWhiteMat]
      );
      centerBoard.position.y = 0.08;
      centerBoard.receiveShadow = true;
      boardGroup.add(centerBoard);

      // Hai chồng thẻ 3D Cơ Hội & Khí Vận bo góc chuẩn kích thước 1:1 khớp đúng 2 ô đặt thẻ trên thiết kế Bàn cờ.png
      function createRoundedCardDeckGeometry(w, h, d, radius) {
        const hw = w / 2, hd = d / 2;
        const r = Math.min(radius, hw, hd);
        const shape = new THREE.Shape();
        shape.moveTo(-hw + r, -hd);
        shape.lineTo(hw - r, -hd);
        shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
        shape.lineTo(hw, hd - r);
        shape.quadraticCurveTo(hw, hd, hw - r, hd);
        shape.lineTo(-hw + r, hd);
        shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
        shape.lineTo(-hw, -hd + r);
        shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: h,
          bevelEnabled: false,
          curveSegments: 16
        });
        // Xoay phẳng trên mặt XZ và đặt tâm theo trục Y = 0
        geo.rotateX(-Math.PI / 2);
        geo.translate(0, -h / 2, 0);
        geo.computeVertexNormals();

        const pos = geo.attributes.position;
        const norm = geo.attributes.normal;
        const uv = geo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const ny = norm.getY(i);
          if (Math.abs(ny) > 0.5) {
            uv.setXY(i, (pos.getX(i) + hw) / w, 1 - (pos.getZ(i) + hd) / d);
          } else {
            uv.setXY(i, (pos.getX(i) + pos.getZ(i)) * 0.25, (pos.getY(i) + h / 2) / h);
          }
        }
        uv.needsUpdate = true;
        return geo;
      }

      // Vân cạnh giấy xếp lớp nhiều lá bài cho thành bo góc chồng thẻ
      const deckEdgeCanvas = document.createElement('canvas');
      deckEdgeCanvas.width = 64;
      deckEdgeCanvas.height = 64;
      const deckEdgeCtx = deckEdgeCanvas.getContext('2d');
      deckEdgeCtx.fillStyle = '#f8fafc';
      deckEdgeCtx.fillRect(0, 0, 64, 64);
      for (let ly = 4; ly < 64; ly += 6) {
        deckEdgeCtx.fillStyle = (ly % 12 === 4) ? '#cbd5e1' : '#e2e8f0';
        deckEdgeCtx.fillRect(0, ly, 64, 1.5);
      }
      const deckEdgeTex = new THREE.CanvasTexture(deckEdgeCanvas);
      deckEdgeTex.wrapS = THREE.RepeatWrapping;
      deckEdgeTex.wrapT = THREE.ClampToEdgeWrapping;

      const deckEdgeMat = new THREE.MeshLambertMaterial({ map: deckEdgeTex, color: 0xe6e9ef });
      const roundedDeckGeo = createRoundedCardDeckGeometry(6.26, 0.34, 3.98, 0.58);

      const chanceTopMat = new THREE.MeshLambertMaterial({
        map: createDeckCardTexture('CƠ HỘI', '#296fad', '#fece15', '?'),
        color: BOARD_TRUE_COLOR_COMP
      });
      const chanceDeckMesh = new THREE.Mesh(
        roundedDeckGeo,
        [chanceTopMat, deckEdgeMat]
      );
      chanceDeckMesh.position.set(8.95, 0.425, 8.95);
      chanceDeckMesh.rotation.y = Math.PI / 4;
      chanceDeckMesh.castShadow = false;
      chanceDeckMesh.userData = { deckType: 'chance' };
      boardGroup.add(chanceDeckMesh);

      const chestTopMat = new THREE.MeshLambertMaterial({
        map: createDeckCardTexture('KHÍ VẬN', '#db2128', '#fece15', '$'),
        color: BOARD_TRUE_COLOR_COMP
      });
      const chestDeckMesh = new THREE.Mesh(
        roundedDeckGeo,
        [chestTopMat, deckEdgeMat]
      );
      chestDeckMesh.position.set(-8.59, 0.425, -8.57);
      chestDeckMesh.rotation.y = Math.PI / 4;
      chestDeckMesh.castShadow = false;
      chestDeckMesh.userData = { deckType: 'chest' };
      boardGroup.add(chestDeckMesh);

      window.deck3DMeshes = [chanceDeckMesh, chestDeckMesh];

      // =====================================================================
      // BỘ 5 LÁ BÀI 3D XÌA QUẠT NGAY TRÊN CỌC CƠ HỘI & KHÍ VẬN TRÊN BÀN CỜ
      // =====================================================================
      const singleFanCardGeo = createRoundedCardDeckGeometry(6.26, 0.055, 3.98, 0.58);
      const fanDeckSpecs = [
        { key: 'chance', deckIdx: 0, x: 8.95,  y: 0.58, z: 8.95,  topMat: chanceTopMat },
        { key: 'chest',  deckIdx: 1, x: -8.59, y: 0.58, z: -8.57, topMat: chestTopMat  }
      ];

      window.boardCardFan3D = {};
      fanDeckSpecs.forEach((spec) => {
        const fanGroup = new THREE.Group();
        fanGroup.position.set(spec.x, spec.y, spec.z);
        fanGroup.rotation.y = Math.PI / 4;
        fanGroup.visible = false;

        const cards = [];
        for (let i = 0; i < 5; i++) {
          const cardMesh = new THREE.Mesh(singleFanCardGeo, [spec.topMat, deckEdgeMat]);
          cardMesh.castShadow = false;
          cardMesh.receiveShadow = false;
          fanGroup.add(cardMesh);
          cards.push(cardMesh);
        }
        boardGroup.add(fanGroup);
        window.boardCardFan3D[spec.key] = { group: fanGroup, cards, deckIdx: spec.deckIdx };
      });

      window.hide3DBoardCardFan = function() {
        if (window.boardCardFan3D) {
          Object.values(window.boardCardFan3D).forEach((entry) => {
            entry.group.visible = false;
            entry.cards.forEach((c) => {
              c.visible = true;
              c.position.set(0, 0, 0);
              c.rotation.set(0, 0, 0);
              c.scale.set(1, 1, 1);
            });
          });
        }
        if (window.deck3DMeshes && window.deck3DMeshes.length >= 2) {
          window.deck3DMeshes[0].position.set(8.95, 0.425, 8.95);
          window.deck3DMeshes[0].scale.set(1, 1, 1);
          window.deck3DMeshes[0].rotation.set(0, Math.PI / 4, 0);
          window.deck3DMeshes[1].position.set(-8.59, 0.425, -8.57);
          window.deck3DMeshes[1].scale.set(1, 1, 1);
          window.deck3DMeshes[1].rotation.set(0, Math.PI / 4, 0);
        }
      };

      // Tính tọa độ pixel, kích thước & góc xoay thực tế trên màn hình của lá bài 3D vừa rút để bàn giao liền mạch sang lá lật 2 mặt (0 độ lệch!)
      window.getPulled3DCardScreenPose = function(deckType, pickIdx = 2) {
        const key = deckType === 'chest' ? 'chest' : 'chance';
        const entry = window.boardCardFan3D && window.boardCardFan3D[key];
        const card = entry && entry.cards && entry.cards[pickIdx];
        if (!card || !camera) {
          return { screenX: window.innerWidth * 0.5, screenY: window.innerHeight * 0.55, scale: 0.42, rotDeg: -8 };
        }
        card.updateWorldMatrix(true, false);
        const worldPos = new THREE.Vector3();
        card.getWorldPosition(worldPos);
        const ndc = worldPos.clone().project(camera);
        const screenX = (ndc.x * 0.5 + 0.5) * window.innerWidth;
        const screenY = (-ndc.y * 0.5 + 0.5) * window.innerHeight;

        const leftPt = new THREE.Vector3(-3.13, 0, 0).applyMatrix4(card.matrixWorld).project(camera);
        const rightPt = new THREE.Vector3(3.13, 0, 0).applyMatrix4(card.matrixWorld).project(camera);
        const lx = (leftPt.x * 0.5 + 0.5) * window.innerWidth;
        const ly = (-leftPt.y * 0.5 + 0.5) * window.innerHeight;
        const rx = (rightPt.x * 0.5 + 0.5) * window.innerWidth;
        const ry = (-rightPt.y * 0.5 + 0.5) * window.innerHeight;
        const cardPxWidth = Math.hypot(rx - lx, ry - ly);
        let rotDeg = Math.atan2(ry - ly, rx - lx) * (180 / Math.PI);
        if (rotDeg > 90) rotDeg -= 180;
        if (rotDeg < -90) rotDeg += 180;

        const targetWidth = Math.min(540, window.innerWidth - 32);
        const scale = Math.max(0.24, Math.min(0.82, cardPxWidth / Math.max(200, targetWidth)));
        return { screenX, screenY, scale, rotDeg };
      };

      // [KHÔNG ĐƯỢC XÓA] Chiếu tọa độ pixel điểm đáp ở BÊN CẠNH (-X) sát mặt bàn cờ để lá bài luồn ngang từ hông chui xuống dưới cùng bộ bài!
      window.getDeckBottomScreenPose = function(deckType) {
        const key = deckType === 'chest' ? 'chest' : 'chance';
        const entry = window.boardCardFan3D && window.boardCardFan3D[key];
        const refObj = entry ? entry.group : (window.deck3DMeshes && window.deck3DMeshes[key === 'chest' ? 1 : 0]);
        if (!refObj || !camera) {
          return { screenX: window.innerWidth * 0.5, screenY: window.innerHeight * 0.6, scale: 0.36, rotDeg: -8 };
        }
        refObj.updateWorldMatrix(true, false);
        // Khớp 100% với điểm bắt đầu bên hông của slipCard trong update3DBoardCardReturnBottom: (-4.2, -0.285, 0)
        const sideOffsetX = -4.2;
        const targetLocal = new THREE.Vector3(sideOffsetX, -0.285, 0);
        const worldPos = targetLocal.applyMatrix4(refObj.matrixWorld);
        const ndc = worldPos.clone().project(camera);
        const screenX = (ndc.x * 0.5 + 0.5) * window.innerWidth;
        const screenY = (-ndc.y * 0.5 + 0.5) * window.innerHeight;

        const leftPt = new THREE.Vector3(sideOffsetX - 3.13, -0.285, 0).applyMatrix4(refObj.matrixWorld).project(camera);
        const rightPt = new THREE.Vector3(sideOffsetX + 3.13, -0.285, 0).applyMatrix4(refObj.matrixWorld).project(camera);
        const lx = (leftPt.x * 0.5 + 0.5) * window.innerWidth;
        const ly = (-leftPt.y * 0.5 + 0.5) * window.innerHeight;
        const rx = (rightPt.x * 0.5 + 0.5) * window.innerWidth;
        const ry = (-rightPt.y * 0.5 + 0.5) * window.innerHeight;
        const cardPxWidth = Math.hypot(rx - lx, ry - ly);
        let rotDeg = Math.atan2(ry - ly, rx - lx) * (180 / Math.PI);
        if (rotDeg > 90) rotDeg -= 180;
        if (rotDeg < -90) rotDeg += 180;

        const targetWidth = Math.min(540, window.innerWidth - 32);
        const scale = Math.max(0.22, Math.min(0.78, cardPxWidth / Math.max(200, targetWidth)));
        return { screenX, screenY, scale, rotDeg };
      };

      // [KHÔNG ĐƯỢC XÓA] Nhấc nghiêng mép hông (-X) của cọc bài 3D lên đón lá bài luồn từ bên cạnh vào (t: 0..1)
      window.update3DBoardDeckPreLift = function(deckType, t) {
        const key = deckType === 'chest' ? 'chest' : 'chance';
        const deckIdx = key === 'chest' ? 1 : 0;
        const baseDeck = window.deck3DMeshes && window.deck3DMeshes[deckIdx];
        if (!baseDeck) return;
        const clamped = Math.max(0, Math.min(1, t));
        const ease = 1 - Math.pow(1 - clamped, 3);
        baseDeck.position.y = 0.425 + 0.62 * ease;
        // rotation.order mặc định 'XYZ' => rotation.z = -0.15 nâng đúng mép hông -X lên giống tay nhấc mép xấp bài!
        baseDeck.rotation.set(0, Math.PI / 4, -0.15 * ease);
        baseDeck.scale.set(1, 1, 1);
      };

      // [KHÔNG ĐƯỢC XÓA] Hiệu ứng 3D: Lá bài đáp ở bên hông (-4.2) luồn ngang qua khe hông chui xuống DƯỚI CÙNG bộ bài -> cọc bài hạ êm xuống đè lên!
      window.update3DBoardCardReturnBottom = function(deckType, phaseT) {
        const key = deckType === 'chest' ? 'chest' : 'chance';
        const otherKey = key === 'chance' ? 'chest' : 'chance';
        if (!window.boardCardFan3D || !window.boardCardFan3D[key]) return;

        if (window.boardCardFan3D[otherKey]) {
          window.boardCardFan3D[otherKey].group.visible = false;
        }
        const entry = window.boardCardFan3D[key];
        const baseDeck = window.deck3DMeshes ? window.deck3DMeshes[entry.deckIdx] : null;
        const t = Math.max(0, Math.min(1, phaseT));

        if (t >= 0.999) {
          entry.group.visible = false;
          if (baseDeck) {
            baseDeck.position.y = 0.425;
            baseDeck.scale.set(1, 1, 1);
            baseDeck.rotation.set(0, Math.PI / 4, 0);
          }
          return;
        }

        entry.group.visible = true;
        const easeInOut = (v) => {
          const x = Math.max(0, Math.min(1, v));
          return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        };

        entry.cards.forEach((c, i) => {
          c.visible = (i === 0);
        });
        const slipCard = entry.cards[0];

        if (t < 0.62) {
          // Giai đoạn 1: Mép hông (-X) cọc bài nhấc nghiêng mở rộng khe đáy, lá bài trượt ngang từ bên cạnh (x=-4.2 -> x=0) chui lọt vào dưới cùng!
          const p = easeInOut(t / 0.62);
          if (baseDeck) {
            baseDeck.position.y = 0.425 + 0.62;
            baseDeck.rotation.set(0, Math.PI / 4, -0.15);
            baseDeck.scale.set(1, 1, 1);
          }
          slipCard.position.set(-4.2 * (1 - p), -0.285, 0);
          slipCard.rotation.set(0, 0, 0);
          slipCard.scale.set(1, 1, 1);
        } else {
          // Giai đoạn 2: Lá bài đã nằm kín dưới cùng -> cọc bài hạ phẳng êm xuống đè khít lên trên
          const settle = easeInOut((t - 0.62) / 0.38);
          if (baseDeck) {
            baseDeck.position.y = 0.425 + 0.62 * (1 - settle);
            baseDeck.rotation.set(0, Math.PI / 4, -0.15 * (1 - settle));
            baseDeck.scale.set(1, 1, 1);
          }
          slipCard.visible = settle < 0.88;
          slipCard.position.set(0, -0.285, 0);
          slipCard.rotation.set(0, 0, 0);
          slipCard.scale.set(1, 1, 1);
        }
      };

      // Cập nhật diễn hoạt 3D ngay tại cọc bài trên bàn cờ:
      // phaseT [0.00 -> 0.48]: Xìa 5 lá 3D hình quạt ngay trên ô Cơ Hội / Khí Vận
      // phaseT [0.48 -> 1.00]: 1 lá được rút trượt ra & nâng nổi lên khỏi quạt, 4 lá kia khép quạt thu gọn về lại cọc -> sẵn sàng bay thẳng ra giữa màn hình!
      window.update3DBoardCardFan = function(deckType, phaseT, pickIdx = 2) {
        const key = deckType === 'chest' ? 'chest' : 'chance';
        const otherKey = key === 'chance' ? 'chest' : 'chance';
        if (!window.boardCardFan3D || !window.boardCardFan3D[key]) return;

        if (window.boardCardFan3D[otherKey]) {
          window.boardCardFan3D[otherKey].group.visible = false;
        }
        const entry = window.boardCardFan3D[key];
        const baseDeck = window.deck3DMeshes ? window.deck3DMeshes[entry.deckIdx] : null;
        const t = Math.max(0, Math.min(1, phaseT));

        if (t <= 0.001) {
          entry.group.visible = false;
          if (baseDeck) {
            baseDeck.scale.set(1, 1, 1);
            baseDeck.position.y = 0.425;
            baseDeck.rotation.set(0, Math.PI / 4, 0);
          }
          return;
        }

        entry.group.visible = true;
        const easeOut = (v) => 1 - Math.pow(1 - Math.max(0, Math.min(1, v)), 3);

        const pivotR = 6.2;
        const maxAngleStep = 0.25; // Góc xìa quạt rộng 5 lá (~ -28° đến +28°)

        if (t < 0.48) {
          // Giai đoạn 1: 5 lá bài trên cọc xìa mượt thành hình quạt 3D ngay trên ô đặt thẻ
          const fanOpen = easeOut(t / 0.48);
          if (baseDeck) {
            baseDeck.scale.set(1, 1 - 0.35 * fanOpen, 1);
            baseDeck.position.y = 0.425 - 0.06 * fanOpen;
          }
          entry.cards.forEach((c, i) => {
            c.visible = true;
            const u = i - 2; // -2, -1, 0, +1, +2
            const ang = u * maxAngleStep * fanOpen;
            const lx = Math.sin(ang) * pivotR;
            const lz = (Math.cos(ang) - 1) * pivotR;
            const ly = (0.30 + i * 0.095) * fanOpen;
            c.position.set(lx, ly, lz);
            c.rotation.set(0, -ang, 0);
            c.scale.set(1, 1, 1);
          });
        } else {
          // Giai đoạn 2: 1 lá trượt & nhấc cao lên khỏi quạt bài, 4 lá kia khép quạt thu gọn về lại cọc
          const pullT = easeOut((t - 0.48) / 0.52);
          const closeFan = 1 - pullT;
          if (baseDeck) {
            baseDeck.scale.set(1, 0.65 + 0.35 * pullT, 1);
            baseDeck.position.y = 0.365 + 0.06 * pullT;
          }
          entry.cards.forEach((c, i) => {
            const u = i - 2;
            if (i === pickIdx) {
              c.visible = true;
              const ang = u * maxAngleStep * (1 - pullT * 0.75);
              const baseX = Math.sin(ang) * pivotR;
              const baseZ = (Math.cos(ang) - 1) * pivotR;
              const outDist = 2.65 * pullT;
              const lx = baseX + Math.sin(ang) * outDist * 0.35;
              const lz = baseZ + Math.cos(ang) * outDist;
              const ly = (0.30 + i * 0.095) + 2.35 * pullT;
              c.position.set(lx, ly, lz);
              c.rotation.set(-0.28 * pullT, -ang, 0);
              const sc = 1 + 0.12 * pullT;
              c.scale.set(sc, sc, sc);
            } else {
              c.visible = closeFan > 0.04;
              const ang = u * maxAngleStep * closeFan;
              const lx = Math.sin(ang) * pivotR;
              const lz = (Math.cos(ang) - 1) * pivotR;
              const ly = (0.30 + i * 0.095) * closeFan;
              c.position.set(lx, ly, lz);
              c.rotation.set(0, -ang, 0);
              c.scale.set(1, 1, 1);
            }
          });
        }
      };

      tileMeshes = [];
      BOARD_TILES.forEach((tile) => {
        const pos = getTilePosition(tile.id);
        const isCorner = (tile.id % 10 === 0);
        const tileW = CELL_SIZE - 0.05;
        const tileH = isCorner ? 0.52 : 0.36;

        const tex = createTileCanvasTexture(tile);
        const isWhiteSide = isCorner || tile.type === 'station' || tile.type === 'utility';
        const sideMat = new THREE.MeshLambertMaterial({
          color: isWhiteSide ? 0xd8dde4 : tile.color
        });
        const topMat = new THREE.MeshLambertMaterial({
          map: tex,
          color: BOARD_TRUE_COLOR_COMP
        });

        const materials = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(tileW, tileH, tileW), materials);
        mesh.position.set(pos.x, tileH / 2 + 0.08, pos.z);
        mesh.rotation.y = pos.rotY;
        mesh.receiveShadow = true;
        mesh.userData = { tileId: tile.id };
        boardGroup.add(mesh);
        tileMeshes.push(mesh);

        if (tile.id === 10) {
          // PHÒNG HỌC LẠI 3D (Bục giảng, Bảng xanh phấn trắng, 4 bàn ghế học sinh có sách vở & bút)
          const studyRoomGroup = new THREE.Group();
          studyRoomGroup.position.set(pos.x, 0.60, pos.z);

          const oakWoodMat = new THREE.MeshStandardMaterial({ color: 0xd49a5a, roughness: 0.48 });
          const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.55 });
          const floorWoodMat = new THREE.MeshStandardMaterial({ color: 0xe6c391, roughness: 0.6 });
          const steelFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 });
          const pageWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
          const pencilYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
          const bookCoverMats = [
            new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }),
            new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }),
            new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 }),
            new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })
          ];

          // 1. Sàn gỗ lớp học nổi nhẹ tách biệt với hành lang ghé thăm
          const classFloor = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.03, 2.38), floorWoodMat);
          classFloor.position.set(0.26, 0.015, -0.20);
          classFloor.receiveShadow = true;
          studyRoomGroup.add(classFloor);

          // 2. Bục giảng gỗ + Khung & Bảng xanh phấn trắng ở mép trong (-Z), hướng mặt ra lớp (+Z)
          const podium = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.07, 0.28), darkWoodMat);
          podium.position.set(0.26, 0.055, -1.24);
          podium.castShadow = true;
          podium.receiveShadow = true;
          studyRoomGroup.add(podium);

          // Hai chân trụ đứng đỡ bảng
          [-0.58, 1.10].forEach(lx => {
            const standPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.62, 0.08), darkWoodMat);
            standPost.position.set(lx, 0.84, -1.26);
            standPost.castShadow = true;
            studyRoomGroup.add(standPost);
          });

          // Vẽ nội dung phấn trắng trên Bảng Xanh
          const bbCanvas = document.createElement('canvas');
          bbCanvas.width = 512;
          bbCanvas.height = 256;
          const bbCtx = bbCanvas.getContext('2d');
          bbCtx.fillStyle = '#144a32';
          bbCtx.fillRect(0, 0, 512, 256);

          // Vệt bụi phấn nhẹ tự nhiên
          bbCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
          bbCtx.fillRect(28, 62, 456, 155);

          // Tiêu đề bảng màu phấn vàng
          bbCtx.fillStyle = '#fde047';
          bbCtx.font = '900 34px Inter, sans-serif';
          bbCtx.textAlign = 'center';
          bbCtx.fillText('LỚP HỌC LẠI VKU', 256, 48);

          // Gạch chân phấn trắng
          bbCtx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
          bbCtx.lineWidth = 3;
          bbCtx.beginPath();
          bbCtx.moveTo(76, 62);
          bbCtx.lineTo(436, 62);
          bbCtx.stroke();

          // Nội dung bài học sinh viên IT VKU (phấn trắng & xanh nhạt)
          bbCtx.fillStyle = '#f8fafc';
          bbCtx.font = '700 22px monospace';
          bbCtx.textAlign = 'left';
          bbCtx.fillText('while (rotMon) {', 32, 108);
          bbCtx.fillText('  onThi(); // GPA+', 32, 138);
          bbCtx.fillText('}', 32, 168);

          // Đường chia cột nhẹ
          bbCtx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          bbCtx.lineWidth = 2;
          bbCtx.beginPath();
          bbCtx.moveTo(278, 78);
          bbCtx.lineTo(278, 224);
          bbCtx.stroke();

          bbCtx.fillStyle = '#bae6fd';
          bbCtx.font = '800 22px Inter, sans-serif';
          bbCtx.fillText('∫ f(x)dx = A+', 300, 114);
          bbCtx.fillStyle = '#fca5a5';
          bbCtx.font = '800 21px Inter, sans-serif';
          bbCtx.fillText('Học phí: $500', 300, 154);
          bbCtx.fillStyle = '#fef08a';
          bbCtx.font = '700 19px Inter, sans-serif';
          bbCtx.fillText('Đổ Số Đôi -> Qua môn!', 294, 198);

          const bbTex = new THREE.CanvasTexture(bbCanvas);
          bbTex.anisotropy = 4;
          const bbFrontMat = new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.72 });

          // Khung gỗ & mặt bảng xanh
          const boardFrame = new THREE.Mesh(
            new THREE.BoxGeometry(1.94, 1.06, 0.07),
            [darkWoodMat, darkWoodMat, darkWoodMat, darkWoodMat, bbFrontMat, darkWoodMat]
          );
          boardFrame.position.set(0.26, 1.18, -1.26);
          boardFrame.castShadow = true;
          studyRoomGroup.add(boardFrame);

          // Viền khung gỗ 4 cạnh nổi quanh bảng
          const topTrim = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.06, 0.095), darkWoodMat);
          topTrim.position.set(0.26, 1.71, -1.255);
          const botTrim = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.06, 0.14), darkWoodMat);
          botTrim.position.set(0.26, 0.65, -1.23); // Kệ phấn
          studyRoomGroup.add(topTrim, botTrim);
          [-0.71, 1.23].forEach(sx => {
            const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.10, 0.095), darkWoodMat);
            sideTrim.position.set(sx, 1.18, -1.255);
            studyRoomGroup.add(sideTrim);
          });

          // Phấn trắng, phấn vàng & đồ lau bảng trên kệ phấn
          const chalkWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), pageWhiteMat);
          chalkWhite.rotation.z = Math.PI / 2;
          chalkWhite.position.set(-0.22, 0.695, -1.19);
          const chalkYellow = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8), pencilYellowMat);
          chalkYellow.rotation.z = Math.PI / 2;
          chalkYellow.position.set(-0.04, 0.695, -1.19);
          const eraser = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.07), bookCoverMats[0]);
          eraser.position.set(0.74, 0.705, -1.19);
          studyRoomGroup.add(chalkWhite, chalkYellow, eraser);

          // Đồng hồ tròn nhỏ treo phía trên giữa bảng
          const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18), darkWoodMat);
          clockBody.rotation.x = Math.PI / 2;
          clockBody.position.set(0.26, 1.84, -1.25);
          const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.045, 18), pageWhiteMat);
          clockFace.rotation.x = Math.PI / 2;
          clockFace.position.set(0.26, 1.84, -1.245);
          studyRoomGroup.add(clockBody, clockFace);

          // 3. Bốn bộ Bàn Học & Ghế Ngồi cho tối đa 4 người chơi rớt môn (2 hàng x 2 cột)
          window.STUDY_ROOM_SEATS = [
            { dx: -0.28, dz: -0.14 }, // Bàn đầu - Trái
            { dx:  0.78, dz: -0.14 }, // Bàn đầu - Phải
            { dx: -0.28, dz:  0.78 }, // Bàn sau - Trái
            { dx:  0.78, dz:  0.78 }  // Bàn sau - Phải
          ];

          const deskConfigs = [
            { x: -0.28, z: -0.58, coverIdx: 0 },
            { x:  0.78, z: -0.58, coverIdx: 1 },
            { x: -0.28, z:  0.34, coverIdx: 2 },
            { x:  0.78, z:  0.34, coverIdx: 3 }
          ];

          deskConfigs.forEach((cfg, dIdx) => {
            const deskGrp = new THREE.Group();
            deskGrp.position.set(cfg.x, 0.03, cfg.z);

            // Mặt bàn gỗ & ngăn bàn
            const tableTop = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.38), oakWoodMat);
            tableTop.position.y = 0.45;
            tableTop.castShadow = true;
            tableTop.receiveShadow = true;
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.028, 0.26), darkWoodMat);
            shelf.position.y = 0.28;
            const frontApron = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.19, 0.028), oakWoodMat);
            frontApron.position.set(0, 0.34, -0.16);
            deskGrp.add(tableTop, shelf, frontApron);

            // 4 chân bàn khung thép
            [-0.36, 0.36].forEach(lx => {
              [-0.15, 0.15].forEach(lz => {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.44, 0.038), steelFrameMat);
                leg.position.set(lx, 0.22, lz);
                deskGrp.add(leg);
              });
            });

            // Quyển vở/sách mở sẵn trên mặt bàn + bút chì + chồng sách nhỏ
            const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.22), bookCoverMats[cfg.coverIdx]);
            bookCover.position.set(-0.04, 0.483, 0.02);
            const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.018, 0.20), pageWhiteMat);
            leftPage.position.set(-0.11, 0.492, 0.02);
            leftPage.rotation.z = -0.06;
            const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.018, 0.20), pageWhiteMat);
            rightPage.position.set(0.03, 0.492, 0.02);
            rightPage.rotation.z = 0.06;
            const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 8), pencilYellowMat);
            pencil.rotation.z = Math.PI / 2;
            pencil.rotation.y = 0.35;
            pencil.position.set(0.16, 0.486, 0.06);

            // Chồng 2 quyển giáo trình nhỏ ở góc bàn
            const stackBook1 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.036, 0.13), bookCoverMats[(cfg.coverIdx + 1) % 4]);
            stackBook1.position.set(0.26, 0.493, -0.08);
            stackBook1.rotation.y = 0.15;
            const stackBook2 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.11), bookCoverMats[(cfg.coverIdx + 2) % 4]);
            stackBook2.position.set(0.26, 0.527, -0.08);
            stackBook2.rotation.y = -0.12;
            deskGrp.add(bookCover, leftPage, rightPage, pencil, stackBook1, stackBook2);

            studyRoomGroup.add(deskGrp);

            // Ghế ngồi học sinh phía sau bàn (hướng mặt về bàn & bảng xanh)
            const chairGrp = new THREE.Group();
            chairGrp.position.set(cfg.x, 0.03, cfg.z + 0.44);

            const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.36), oakWoodMat);
            seat.position.y = 0.22;
            seat.castShadow = true;
            const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.038), oakWoodMat);
            backrest.position.set(0, 0.39, 0.16);
            backrest.castShadow = true;
            chairGrp.add(seat, backrest);

            [-0.19, 0.19].forEach(lx => {
              [-0.14, 0.14].forEach(lz => {
                const cLeg = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.032), steelFrameMat);
                cLeg.position.set(lx, 0.11, lz);
                chairGrp.add(cLeg);
              });
              const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), steelFrameMat);
              backPost.position.set(lx, 0.32, 0.16);
              chairGrp.add(backPost);
            });

            studyRoomGroup.add(chairGrp);
          });

          studyRoomGroup.traverse((child) => {
            if (child.isMesh) child.castShadow = false;
          });
          boardGroup.add(studyRoomGroup);
        }
      });

      // 2 viên xúc xắc bo tròn các cạnh & góc: Viên 1 Đỏ Ruby, Viên 2 Xanh Sapphire (chấm trắng nổi bật trên nền bàn cờ)
      const diceThemes = ['red', 'blue'];
      window.diceSingleFaceMatsByDie = diceThemes.map((theme) => {
        const mapByPip = {};
        for (let pip = 1; pip <= 6; pip++) {
          mapByPip[pip] = new THREE.MeshStandardMaterial({
            map: createDiceFaceTexture(pip, theme),
            roughness: 0.14,
            metalness: 0.08
          });
        }
        return mapByPip;
      });
      window.diceTumbleMaterialsByDie = window.diceSingleFaceMatsByDie.map((m) => [
        m[1], m[6], m[2], m[5], m[3], m[4]
      ]);
      // Giữ alias tương thích ngược
      window.diceSingleFaceMat = window.diceSingleFaceMatsByDie[0];
      window.diceTumbleMaterials = window.diceTumbleMaterialsByDie[0];

      const roundedDiceGeo = createRoundedDiceGeometry(1.88, 0.34, 8);
      diceMeshes = [];
      for (let d = 0; d < 2; d++) {
        const initPip = 6;
        const die = new THREE.Mesh(
          roundedDiceGeo,
          Array(6).fill(window.diceSingleFaceMatsByDie[d][initPip])
        );
        die.rotation.order = 'XYZ';
        die.position.set(0.95 + d * 2.4, 1.19, 1.55 - d * 1.0);
        die.castShadow = false;
        die.userData = { dieIndex: d, dieTheme: diceThemes[d] };
        boardGroup.add(die);
        diceMeshes.push(die);
      }

      window.stepHighlightMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.92, 28),
        new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
      );
      window.stepHighlightMesh.rotation.x = -Math.PI / 2;
      window.stepHighlightMesh.position.y = 0.48;
      window.stepHighlightMesh.visible = false;
      boardGroup.add(window.stepHighlightMesh);

      placePrebuiltCampusModelsOnBoard();
      buildToyCityBackdrop();
    }

    function createPlayerOverheadShapeTexture(playerName, badgeColor = '#eab308') {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 192;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 512, 192);

      // Speech-bubble / Callout Pill Shape with Downward Pointer Arrow
      ctx.fillStyle = badgeColor;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 12;

      ctx.beginPath();
      ctx.roundRect(20, 14, 472, 118, 44);
      ctx.fill();
      ctx.stroke();

      // Downward pointer triangle at bottom-center
      ctx.beginPath();
      ctx.moveTo(222, 128);
      ctx.lineTo(256, 180);
      ctx.lineTo(290, 128);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Re-fill inner seam of triangle
      ctx.fillRect(224, 120, 64, 14);

      // Bold Player Name Text inside shape
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.font = '900 54px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(playerName, 256, 75);

      return new THREE.CanvasTexture(c);
    }

    function getSharedContactShadowResources() {
      if (window._sharedContactShadowGeo && window._sharedContactShadowMat) {
        return { geo: window._sharedContactShadowGeo, mat: window._sharedContactShadowMat };
      }
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
      g.addColorStop(0.58, 'rgba(15, 23, 42, 0.16)');
      g.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);

      window._sharedContactShadowGeo = new THREE.CircleGeometry(0.82, 16);
      window._sharedContactShadowMat = new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false
      });
      return { geo: window._sharedContactShadowGeo, mat: window._sharedContactShadowMat };
    }

    function rebuildPlayerTokensOnBoard() {
      tokenGroups.forEach(t => boardGroup.remove(t));
      tokenGroups = [];
      const shadowRes = getSharedContactShadowResources();
      state.players.forEach((p, idx) => {
        const token = buildCartoon3DCharacter(p.charId, p.hex);
        token.scale.set(0.82, 0.82, 0.82);

        // Bóng tròn tiếp xúc siêu nhẹ dưới chân nhân vật (không tốn GPU shadow map, giữ cảm giác đứng vững khi nhảy)
        const contactShadow = new THREE.Mesh(shadowRes.geo, shadowRes.mat);
        contactShadow.rotation.x = -Math.PI / 2;
        contactShadow.position.set(0, 0.05, 0);
        token.add(contactShadow);

        // Floating 3D Shape Text Callout above the character's head
        const tagTex = createPlayerOverheadShapeTexture(p.name, p.color);
        const tagMat = new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthTest: false });
        const tagSprite = new THREE.Sprite(tagMat);
        tagSprite.position.set(0, 3.35, 0);
        tagSprite.scale.set(3.4, 1.28, 1);
        tagSprite.renderOrder = 999;
        tagSprite.visible = (state.focusedPlayerIndex === idx);
        token.add(tagSprite);

        // Glowing ground ring under the character when focused
        const focusRing = new THREE.Mesh(
          new THREE.RingGeometry(0.72, 1.05, 32),
          new THREE.MeshBasicMaterial({ color: p.hex, side: THREE.DoubleSide })
        );
        focusRing.rotation.x = -Math.PI / 2;
        focusRing.position.set(0, 0.06, 0);
        focusRing.visible = (state.focusedPlayerIndex === idx);
        token.add(focusRing);

        token.userData.contactShadow = contactShadow;
        token.userData.nameSprite = tagSprite;
        token.userData.focusRing = focusRing;
        token.userData.lastRenderedName = p.name;

        boardGroup.add(token);
        tokenGroups.push(token);
      });
      syncTokenPositions();
    }

    function buildToyCityBackdrop() {
      const treeGreenMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.6 });
      const treeCoords = [
        [-22, -11], [-22, -7.5], [-22, -4], [22, 5], [22, 8.5], [22, 12],
        [-11, 22.5], [-7.5, 22.5], [8.5, -22.5], [12, -22.5], [-25, 22.5], [25, -22.5]
      ];
      treeCoords.forEach(([tx, tz]) => {
        const tree = new THREE.Group();
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 16), treeGreenMat);
        c1.position.y = 0.2;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.8, 16), treeGreenMat);
        c2.position.y = 1.2;
        tree.add(c1, c2);
        tree.position.set(tx, -1.1, tz);
        scene.add(tree);
      });

      // Đã xóa 2 khối màu hồng/đỏ (-25, -32) và màu cam (10, -33) phía sau bàn cờ

      // =====================================================================
      // 3D TÒA NHÀ TRUNG TÂM HÀNH CHÍNH ĐÀ NẴNG (THAY KHỐI MÀU XANH TÍM)
      // =====================================================================
      const daNangAdminGroup = new THREE.Group();

      const dnStoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55 });
      const dnDarkStoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 });
      const dnLouverWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.6 });
      const dnSilverRibMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.45, roughness: 0.25 });
      const dnCanopyGlassMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.55,
        roughness: 0.15,
        metalness: 0.2
      });

      // 1. Sân nền phía trước tòa nhà
      const dnPlaza = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 0.22, 7.6),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 })
      );
      dnPlaza.position.set(0, 0.11, 0.5);
      dnPlaza.receiveShadow = true;
      daNangAdminGroup.add(dnPlaza);

      // 2. Khối đế 3 tầng (Podium) có mặt tiền đá sáng, sảnh kính tối ở giữa & chữ bảng hiệu
      const podiumCanvas = document.createElement('canvas');
      podiumCanvas.width = 1024;
      podiumCanvas.height = 320;
      const pCtx = podiumCanvas.getContext('2d');

      // Nền đá xám sáng hai cánh
      pCtx.fillStyle = '#d1d5db';
      pCtx.fillRect(0, 0, 1024, 320);

      // Mảng lam gỗ nâu đậm ở 2 mép ngoài cùng
      pCtx.fillStyle = '#4a3528';
      pCtx.fillRect(0, 0, 76, 320);
      pCtx.fillRect(948, 0, 76, 320);
      pCtx.strokeStyle = '#2d1e16';
      pCtx.lineWidth = 3;
      for (let ly = 12; ly < 320; ly += 14) {
        pCtx.beginPath();
        pCtx.moveTo(0, ly); pCtx.lineTo(76, ly);
        pCtx.moveTo(948, ly); pCtx.lineTo(1024, ly);
        pCtx.stroke();
      }

      // Lưới ron đá mờ & các ô lỗ thoáng vuông nhỏ đặc trưng trên 2 cánh đá
      pCtx.strokeStyle = '#b0b8c1';
      pCtx.lineWidth = 2;
      for (let x = 76; x <= 948; x += 64) {
        pCtx.beginPath(); pCtx.moveTo(x, 0); pCtx.lineTo(x, 320); pCtx.stroke();
      }
      for (let y = 64; y < 320; y += 64) {
        pCtx.beginPath(); pCtx.moveTo(76, y); pCtx.lineTo(948, y); pCtx.stroke();
      }
      pCtx.fillStyle = '#475569';
      [115, 165, 215, 265, 760, 810, 860, 905].forEach(dx => {
        [62, 160, 225, 275].forEach(dy => {
          pCtx.fillRect(dx, dy, 8, 8);
        });
      });

      // Sảnh kính tối thụt vào ở trung tâm khối đế
      pCtx.fillStyle = '#18222e';
      pCtx.fillRect(320, 18, 384, 302);
      pCtx.strokeStyle = '#475569';
      pCtx.lineWidth = 5;
      for (let gx = 368; gx < 704; gx += 48) {
        pCtx.beginPath(); pCtx.moveTo(gx, 18); pCtx.lineTo(gx, 320); pCtx.stroke();
      }
      pCtx.fillStyle = '#0f172a';
      pCtx.fillRect(450, 175, 124, 145);

      // Chữ bảng hiệu vàng đồng hai bên sảnh
      pCtx.fillStyle = '#a16207';
      pCtx.font = '800 18px Inter, sans-serif';
      pCtx.textAlign = 'center';
      pCtx.fillText('TRUNG TÂM HỘI NGHỊ', 198, 122);
      pCtx.font = '700 13px Inter, sans-serif';
      pCtx.fillText('THÀNH PHỐ ĐÀ NẴNG', 198, 144);

      pCtx.fillStyle = '#0369a1';
      pCtx.beginPath();
      pCtx.arc(826, 86, 16, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = '#1e293b';
      pCtx.font = '800 17px Inter, sans-serif';
      pCtx.fillText('TRUNG TÂM HÀNH CHÍNH', 826, 124);
      pCtx.font = '700 13px Inter, sans-serif';
      pCtx.fillText('THÀNH PHỐ ĐÀ NẴNG', 826, 146);

      const podiumFrontTex = new THREE.CanvasTexture(podiumCanvas);
      podiumFrontTex.anisotropy = 4;
      const podiumFrontMat = new THREE.MeshStandardMaterial({ map: podiumFrontTex, roughness: 0.45 });

      const podiumBody = new THREE.Mesh(
        new THREE.BoxGeometry(8.4, 2.55, 5.2),
        [dnLouverWoodMat, dnLouverWoodMat, dnDarkStoneMat, dnStoneMat, podiumFrontMat, dnStoneMat]
      );
      podiumBody.position.set(0, 1.48, 0);
      podiumBody.castShadow = true;
      podiumBody.receiveShadow = true;
      daNangAdminGroup.add(podiumBody);

      // Mái đón sảnh vươn rộng phía trước khối đế (Cantilever Canopy)
      const frontCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.34, 2.3), dnStoneMat);
      frontCanopy.position.set(0, 2.86, 2.65);
      frontCanopy.castShadow = true;
      const frontCanopyUnder = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 2.1), dnDarkStoneMat);
      frontCanopyUnder.position.set(0, 2.64, 2.60);
      daNangAdminGroup.add(frontCanopy, frontCanopyUnder);

      // Hai mái kính vươn nhẹ trên nóc 2 cánh trái/phải của khối đế
      [-3.15, 3.15].forEach(cx => {
        const wingGlassRoof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 4.6), dnCanopyGlassMat);
        wingGlassRoof.position.set(cx, 2.98, 0.35);
        daNangAdminGroup.add(wingGlassRoof);
      });

      // 3. Thân tháp hình trái bắp (LatheGeometry uốn cong thon dần lên đỉnh)
      function getAdminTowerRadius(t) {
        // t từ 0 (chân tháp tại y=2.6) đến 1 (đỉnh tháp tại y=16.0)
        if (t < 0.22) {
          return 2.02 + Math.sin((t / 0.22) * (Math.PI / 2)) * 0.42; // Hơi phình ở 1/4 thân dưới
        }
        const u = (t - 0.22) / 0.78;
        return 2.44 - Math.pow(u, 1.45) * 1.18; // Thuôn cong mềm dần lên đỉnh
      }

      const towerBaseY = 2.65;
      const towerHeight = 13.4;
      const lathePoints = [];
      const profileSegs = 36;
      for (let i = 0; i <= profileSegs; i++) {
        const t = i / profileSegs;
        const r = getAdminTowerRadius(t);
        lathePoints.push(new THREE.Vector2(r, towerBaseY + t * towerHeight));
      }
      // Bo nhẹ phần đỉnh tháp
      lathePoints.push(new THREE.Vector2(1.05, towerBaseY + towerHeight + 0.32));
      lathePoints.push(new THREE.Vector2(0.02, towerBaseY + towerHeight + 0.45));

    // Texture vách kính xanh ngọc sáng có vệt phản quang chéo + lưới tầng rõ nét
      const glassCanvas = document.createElement('canvas');
      glassCanvas.width = 1024;
      glassCanvas.height = 1024;
      const gCtx = glassCanvas.getContext('2d');

      const glassGrad = gCtx.createLinearGradient(0, 0, 1024, 0);
      glassGrad.addColorStop(0.00, '#4ea3b8');
      glassGrad.addColorStop(0.25, '#76c5d6');
      glassGrad.addColorStop(0.48, '#b8e8f5');
      glassGrad.addColorStop(0.56, '#ffffff');
      glassGrad.addColorStop(0.68, '#7cc9db');
      glassGrad.addColorStop(1.00, '#4ea3b8');
      gCtx.fillStyle = glassGrad;
      gCtx.fillRect(0, 0, 1024, 1024);

      // Các dải phản quang trắng chéo tạo cảm giác mặt kính
      gCtx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      [
        [80, 1024, 340, 0, 55],
        [240, 1024, 500, 0, 28],
        [620, 1024, 880, 0, 65]
      ].forEach(([x1, y1, x2, y2, w]) => {
        gCtx.beginPath();
        gCtx.moveTo(x1, y1);
        gCtx.lineTo(x2, y2);
        gCtx.lineTo(x2 + w, y2);
        gCtx.lineTo(x1 + w, y1);
        gCtx.closePath();
        gCtx.fill();
      });

      // Lưới khung nhôm chia tầng & ô kính
      gCtx.strokeStyle = 'rgba(30, 64, 82, 0.55)';
      gCtx.lineWidth = 3;
      for (let y = 0; y < 1024; y += 28) {
        gCtx.fillStyle = 'rgba(30, 75, 92, 0.22)';
        gCtx.fillRect(0, y, 1024, 7);
        gCtx.beginPath(); gCtx.moveTo(0, y); gCtx.lineTo(1024, y); gCtx.stroke();
      }
      gCtx.lineWidth = 2;
      for (let x = 0; x < 1024; x += 24) {
        gCtx.beginPath(); gCtx.moveTo(x, 0); gCtx.lineTo(x, 1024); gCtx.stroke();
      }

      // Dải tầng kỹ thuật gần đỉnh tháp
      gCtx.fillStyle = 'rgba(25, 55, 70, 0.65)';
      gCtx.fillRect(0, 118, 1024, 24);
      gCtx.strokeStyle = '#e2e8f0';
      gCtx.lineWidth = 3;
      gCtx.beginPath();
      gCtx.moveTo(0, 118); gCtx.lineTo(1024, 118);
      gCtx.moveTo(0, 142); gCtx.lineTo(1024, 142);
      gCtx.stroke();

      const towerGlassTex = new THREE.CanvasTexture(glassCanvas);
      towerGlassTex.wrapS = THREE.RepeatWrapping;
      towerGlassTex.anisotropy = 4;

      // Lõi bên trong tạo chiều sâu khi nhìn xuyên qua lớp kính
      const innerCore = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.75, towerHeight - 0.6, 24),
        new THREE.MeshStandardMaterial({ color: 0x386675, roughness: 0.7 })
      );
      innerCore.position.y = towerBaseY + towerHeight / 2;
      daNangAdminGroup.add(innerCore);

      // Kính bóng bắt sáng trắng (không bị tối đen)
      const towerMesh = new THREE.Mesh(
        new THREE.LatheGeometry(lathePoints, 48),
        new THREE.MeshPhongMaterial({
          map: towerGlassTex,
          color: 0xdff6fc,
          specular: new THREE.Color(0xffffff),
          shininess: 120,
          emissive: new THREE.Color(0x164e63),
          emissiveIntensity: 0.22,
          transparent: true,
          opacity: 0.88
        })
      );
      towerMesh.castShadow = true;
      towerMesh.receiveShadow = true;
      daNangAdminGroup.add(towerMesh);

      // 4. Sáu đường gân nhôm bạc uốn xoắn nhẹ dọc từ chân lên đỉnh tháp
      const numRibs = 6;
      for (let rIdx = 0; rIdx < numRibs; rIdx++) {
        const baseAngle = (rIdx / numRibs) * Math.PI * 2 + 0.35;
        const ribPts = [];
        const ribSegs = 20;
        for (let s = 0; s <= ribSegs; s++) {
          const t = s / ribSegs;
          const rad = getAdminTowerRadius(t) + 0.055;
          const twist = baseAngle + t * 0.48; // Độ uốn cong thanh lịch dọc thân tháp
          ribPts.push(new THREE.Vector3(
            Math.cos(twist) * rad,
            towerBaseY + t * towerHeight,
            Math.sin(twist) * rad
          ));
        }
        const ribCurve = new THREE.CatmullRomCurve3(ribPts);
        const ribMesh = new THREE.Mesh(
          new THREE.TubeGeometry(ribCurve, 28, 0.065, 8, false),
          dnSilverRibMat
        );
        ribMesh.castShadow = true;
        daNangAdminGroup.add(ribMesh);
      }

      // 5. Cột cờ đỏ & Hàng cây cau cảnh trước mặt tiền
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
      const flagRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, side: THREE.DoubleSide });
      [-0.45, 0.45].forEach(fx => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.9, 8), poleMat);
        pole.position.set(fx, 1.65, 3.45);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.03), flagRedMat);
        flag.position.set(fx + 0.31, 2.85, 3.45);
        daNangAdminGroup.add(pole, flag);
      });

      const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.8 });
      const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3f7d20, roughness: 0.6 });
      [-2.3, -1.5, 1.5, 2.3].forEach(px => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.85, 8), palmTrunkMat);
        trunk.position.set(px, 1.12, 3.35);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.65, 7), palmLeafMat);
        crown.position.set(px, 2.15, 3.35);
        daNangAdminGroup.add(trunk, crown);
      });

      // Đặt đúng vị trí khối xanh tím cũ (-36, -28) và xoay mặt tiền hướng về bàn cờ
      daNangAdminGroup.position.set(-36, -1.7, -28);
      daNangAdminGroup.rotation.y = Math.PI * 0.26;
      scene.add(daNangAdminGroup);

      // 3D MATTE-CLAY DRAGON BRIDGE (CẦU RỒNG ĐÀ NẴNG - IMAGE 2 STYLE: 4 STEPPED ARCHES, PURE 3D SCULPTED GOLD HEAD, GREY CONCRETE DECK, BLUE JEEP)
      const dragonBridgeGroup = new THREE.Group();
      const dbGoldMat = new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.40,
        metalness: 0.06,
        emissive: 0xd97706,
        emissiveIntensity: 0.08
      });
      const dbBrightGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.36,
        metalness: 0.05,
        emissive: 0xeab308,
        emissiveIntensity: 0.08
      });
      const dbDeepGoldMat = new THREE.MeshStandardMaterial({
        color: 0xca8a04,
        roughness: 0.44,
        metalness: 0.06
      });
      const dbEyeBrownMat = new THREE.MeshStandardMaterial({
        color: 0x5c3a18,
        roughness: 0.35
      });
      const dbAsphaltMat = new THREE.MeshStandardMaterial({
        color: 0x8c96a3,
        roughness: 0.62
      });
      const dbConcreteMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.45
      });
      const dbPierOchreMat = new THREE.MeshStandardMaterial({
        color: 0xb89645,
        roughness: 0.55
      });

      const bridgeLen = 28.5;
      const deckY = 2.65;

      // 1. Stepped Ochre Concrete Bridge Piers + Light-Grey Concrete Deck + Grey Asphalt Roadway
      [-10.8, -5.2, 0.4, 6.0].forEach(px => {
        const pierCol = new THREE.Mesh(new THREE.BoxGeometry(1.4, deckY - 0.35, 3.8), dbPierOchreMat);
        pierCol.position.set(px, (deckY - 0.35) / 2, 0);
        pierCol.castShadow = true;
        const pierCap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 4.3), dbPierOchreMat);
        pierCap.position.set(px, deckY - 0.22, 0);
        dragonBridgeGroup.add(pierCol, pierCap);
      });

      // Sleek light-grey concrete bridge girder & side curbs (no red brick, no fence posts)
      const concreteGirder = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.48, 4.9), dbConcreteMat);
      concreteGirder.position.set(0, deckY, 0);
      concreteGirder.castShadow = true;
      concreteGirder.receiveShadow = true;
      dragonBridgeGroup.add(concreteGirder);

      const roadSurface = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen - 0.1, 0.08, 4.1), dbAsphaltMat);
      roadSurface.position.set(0, deckY + 0.25, 0);
      roadSurface.receiveShadow = true;
      dragonBridgeGroup.add(roadSurface);

      // Clean light-grey raised outer curbs & central median strip
      [-2.22, 0, 2.22].forEach((sz, idx) => {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(bridgeLen, idx === 1 ? 0.16 : 0.24, idx === 1 ? 0.56 : 0.44),
          dbConcreteMat
        );
        curb.position.set(0, deckY + 0.32, sz);
        dragonBridgeGroup.add(curb);
      });

      // Crisp white dashed highway lane markings
      const laneWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      for (let lx = -12.6; lx <= 12.6; lx += 2.1) {
        [-1.12, 1.12].forEach(lz => {
          const dash = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.04, 0.13), laneWhiteMat);
          dash.position.set(lx, deckY + 0.30, lz);
          dragonBridgeGroup.add(dash);
        });
      }

      // 2. Four Stepped Matte-Gold 3D Extruded Dragon Body Arches (Image 2 style: clean stepped 3D arch ribs, no black rings)
      function createStepped3DDragonArch(archCenterX, spanW = 4.6, archH = 2.65) {
        const archGroup = new THREE.Group();
        archGroup.position.set(archCenterX, deckY + 0.32, 0);

        const layers = [
          { rxOuter: spanW * 0.52, ryOuter: archH,        rxInner: spanW * 0.42, ryInner: archH * 0.78, depth: 0.46, mat: dbBrightGoldMat },
          { rxOuter: spanW * 0.43, ryOuter: archH * 0.80, rxInner: spanW * 0.33, ryInner: archH * 0.58, depth: 0.62, mat: dbGoldMat },
          { rxOuter: spanW * 0.34, ryOuter: archH * 0.60, rxInner: spanW * 0.25, ryInner: archH * 0.40, depth: 0.76, mat: dbDeepGoldMat }
        ];

        const curveSegs = 24;
        layers.forEach((L) => {
          const archShape = new THREE.Shape();
          for (let i = 0; i <= curveSegs; i++) {
            const a = Math.PI * (1 - i / curveSegs);
            const x = Math.cos(a) * L.rxOuter;
            const y = Math.sin(a) * L.ryOuter;
            if (i === 0) archShape.moveTo(x, y);
            else archShape.lineTo(x, y);
          }
          for (let i = curveSegs; i >= 0; i--) {
            const a = Math.PI * (1 - i / curveSegs);
            const x = Math.cos(a) * L.rxInner;
            const y = Math.sin(a) * L.ryInner;
            archShape.lineTo(x, y);
          }
          archShape.closePath();

          const archGeo = new THREE.ExtrudeGeometry(archShape, {
            depth: L.depth,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.03,
            bevelSegments: 2
          });
          const archMesh = new THREE.Mesh(archGeo, L.mat);
          archMesh.position.z = -L.depth / 2;
          archMesh.castShadow = true;
          archMesh.receiveShadow = true;
          archGroup.add(archMesh);
        });

        // 4 Sculpted Golden Dorsal Fins along the top curve of each arch
        [0.24, 0.44, 0.64, 0.82].forEach(t => {
          const a = Math.PI * (1 - t);
          const fx = Math.cos(a) * (spanW * 0.50);
          const fy = Math.sin(a) * (archH * 0.96);

          const finShape = new THREE.Shape();
          finShape.moveTo(-0.42, -0.12);
          finShape.quadraticCurveTo(-0.15, 0.38, -0.48, 0.56);
          finShape.quadraticCurveTo(0.18, 0.42, 0.44, -0.12);
          finShape.closePath();

          const finGeo = new THREE.ExtrudeGeometry(finShape, {
            depth: 0.28,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.03,
            bevelSegments: 2
          });
          const finMesh = new THREE.Mesh(finGeo, dbBrightGoldMat);
          finMesh.position.set(fx, fy, -0.14);
          finMesh.rotation.z = -(a - Math.PI / 2) * 0.78;
          finMesh.castShadow = true;
          archGroup.add(finMesh);
        });

        // Vertical Golden Support Rods under the inner arch
        for (let cx = -spanW * 0.20; cx <= spanW * 0.20; cx += spanW * 0.08) {
          const norm = cx / (spanW * 0.25);
          const rodH = Math.sqrt(Math.max(0.05, 1 - norm * norm)) * (archH * 0.42);
          [-0.14, 0.14].forEach(rz => {
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, rodH, 8), dbDeepGoldMat);
            rod.position.set(cx, rodH / 2, rz);
            archGroup.add(rod);
          });
        }

        return archGroup;
      }

      // 4 Arches from left to right, matching Image 2
      dragonBridgeGroup.add(createStepped3DDragonArch(-11.0, 4.3, 2.45));
      dragonBridgeGroup.add(createStepped3DDragonArch(-5.8,  4.5, 2.60));
      dragonBridgeGroup.add(createStepped3DDragonArch(-0.4,  4.7, 2.72));
      dragonBridgeGroup.add(createStepped3DDragonArch(5.0,   4.9, 2.85));

      // 3. Pure 3D Sculpted Multi-Layered Matte-Gold Dragon Head & Neck (Image 2 style: NO 2D black outlines!)
      const headGroup = new THREE.Group();
      headGroup.position.set(8.6, deckY + 0.26, 0);

      // Layer A: Main Full Silhouette Extruded in Matte Gold
      const dhContourUV = [[0.054, 0.004], [0.064, 0.056], [0.011, 0.036], [0.0, 0.048], [0.046, 0.132], [0.132, 0.208], [0.132, 0.224], [0.086, 0.212], [0.082, 0.228], [0.132, 0.288], [0.211, 0.336], [0.164, 0.344], [0.121, 0.372], [0.204, 0.408], [0.286, 0.48], [0.186, 0.468], [0.146, 0.484], [0.121, 0.524], [0.214, 0.564], [0.111, 0.556], [0.079, 0.568], [0.029, 0.628], [0.039, 0.684], [0.093, 0.716], [0.229, 0.712], [0.314, 0.76], [0.243, 0.764], [0.196, 0.784], [0.182, 0.844], [0.189, 0.868], [0.225, 0.9], [0.375, 0.9], [0.421, 0.92], [0.45, 0.96], [0.511, 0.992], [0.593, 0.98], [0.693, 0.92], [0.711, 0.964], [0.754, 1.0], [0.789, 0.996], [0.814, 0.976], [0.868, 0.98], [0.914, 0.932], [0.957, 0.94], [0.996, 0.876], [0.989, 0.808], [0.971, 0.768], [0.993, 0.716], [0.982, 0.632], [0.961, 0.612], [0.932, 0.632], [0.904, 0.612], [0.886, 0.616], [0.861, 0.576], [0.879, 0.572], [0.925, 0.596], [0.957, 0.576], [0.957, 0.512], [0.911, 0.412], [0.807, 0.32], [0.789, 0.316], [0.796, 0.364], [0.75, 0.312], [0.661, 0.248], [0.639, 0.248], [0.668, 0.292], [0.604, 0.244], [0.536, 0.22], [0.45, 0.096], [0.411, 0.004], [0.057, 0.004]];
      const dhShape = new THREE.Shape();
      dhContourUV.forEach(([u, v], idx) => {
        if (idx === 0) dhShape.moveTo(u, v);
        else dhShape.lineTo(u, v);
      });
      dhShape.closePath();

      const dhBaseGeo = new THREE.ExtrudeGeometry(dhShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.026,
        bevelSize: 0.014,
        bevelSegments: 4
      });
      const dhBaseMesh = new THREE.Mesh(dhBaseGeo, dbGoldMat);
      dhBaseMesh.scale.set(5.4, 4.8, 4.8);
      dhBaseMesh.position.set(0, 0, -0.38);
      dhBaseMesh.castShadow = true;
      dhBaseMesh.receiveShadow = true;
      headGroup.add(dhBaseMesh);

      // Helper to add raised 3D sculpted gold relief shapes on both sides of the Dragon Head
      function addSculptedReliefLayer(ptsUV, depthVal, zHalfSpan, mat) {
        const s = new THREE.Shape();
        ptsUV.forEach(([u, v], idx) => {
          if (idx === 0) s.moveTo(u, v);
          else s.lineTo(u, v);
        });
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, {
          depth: depthVal,
          bevelEnabled: true,
          bevelThickness: 0.022,
          bevelSize: 0.012,
          bevelSegments: 3
        });
        const m = new THREE.Mesh(g, mat);
        m.scale.set(5.4, 4.8, 4.8);
        m.position.set(0, 0, -zHalfSpan);
        m.castShadow = true;
        headGroup.add(m);
      }

      // Layer B1: Raised 3D Curved Neck Ridge & Cheek Plumes
      addSculptedReliefLayer([
        [0.14, 0.01], [0.09, 0.12], [0.18, 0.28], [0.30, 0.44],
        [0.37, 0.56], [0.43, 0.52], [0.36, 0.34], [0.27, 0.16], [0.23, 0.01]
      ], 0.21, 0.50, dbBrightGoldMat);

      // Layer B2: Raised 3D Swept-Back Brow & Upper Mane Plumes
      addSculptedReliefLayer([
        [0.31, 0.68], [0.42, 0.80], [0.54, 0.87], [0.64, 0.84],
        [0.68, 0.72], [0.60, 0.75], [0.48, 0.71], [0.38, 0.62]
      ], 0.22, 0.53, dbBrightGoldMat);

      // Layer B3: Raised 3D Flowing Mustache & Spiky 3-Pointed Chin Beard
      addSculptedReliefLayer([
        [0.40, 0.33], [0.47, 0.48], [0.58, 0.53], [0.73, 0.51],
        [0.82, 0.58], [0.85, 0.52], [0.79, 0.35], [0.71, 0.26],
        [0.72, 0.38], [0.64, 0.27], [0.56, 0.23], [0.59, 0.37], [0.47, 0.29]
      ], 0.23, 0.55, dbBrightGoldMat);

      // Layer B4: 4 Staggered 3D Fan Snout Crest Lobes at the Front (matching Image 2's 3D layered nose fan)
      addSculptedReliefLayer([
        [0.69, 0.76], [0.72, 0.94], [0.80, 0.97], [0.84, 0.85], [0.79, 0.73]
      ], 0.24, 0.58, dbBrightGoldMat);
      addSculptedReliefLayer([
        [0.78, 0.74], [0.83, 0.95], [0.89, 0.94], [0.91, 0.78], [0.84, 0.71]
      ], 0.21, 0.50, dbGoldMat);
      addSculptedReliefLayer([
        [0.86, 0.72], [0.90, 0.92], [0.95, 0.89], [0.96, 0.74], [0.90, 0.69]
      ], 0.18, 0.43, dbDeepGoldMat);

      // Layer C: 3D Sculpted Dragon Eye on Both Sides (Golden Eyelid Ring + Brown 3D Iris + Crisp White 3D Highlight Dot)
      [-0.64, 0.64].forEach(ez => {
        const sideSign = ez > 0 ? 1 : -1;
        const eyeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 24), dbBrightGoldMat);
        eyeRim.rotation.x = Math.PI / 2;
        eyeRim.scale.set(0.86, 1, 1.12);
        eyeRim.position.set(3.10, 3.32, ez);

        const eyeIris = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.20, 24), dbEyeBrownMat);
        eyeIris.rotation.x = Math.PI / 2;
        eyeIris.scale.set(0.84, 1, 1.12);
        eyeIris.position.set(3.12, 3.31, ez + sideSign * 0.03);

        const eyeGlint = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.23, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        eyeGlint.rotation.x = Math.PI / 2;
        eyeGlint.position.set(3.20, 3.42, ez + sideSign * 0.04);

        headGroup.add(eyeRim, eyeIris, eyeGlint);
      });

      dragonBridgeGroup.add(headGroup);

      // 4. 3D Boxy Sky-Blue Jeep/Jimny SUV & White Sedan on the Bridge Deck (matching Image 2)
      const jeepGroup = new THREE.Group();
      const jeepBlueMat = new THREE.MeshStandardMaterial({ color: 0x2589bd, roughness: 0.35 });
      const jeepDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
      const jeepWinMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.3, roughness: 0.2 });

      const jLower = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.46, 0.84), jeepBlueMat);
      jLower.position.y = 0.34;
      const jUpper = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.44, 0.80), jeepBlueMat);
      jUpper.position.set(-0.16, 0.76, 0);
      const jWin = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.82), jeepWinMat);
      jWin.position.set(-0.14, 0.76, 0);
      const jBumper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.14, 0.88), jeepDarkMat);
      jBumper.position.y = 0.18;
      [-0.52, 0.52].forEach(wx => {
        [-0.40, 0.40].forEach(wz => {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 16), jeepDarkMat);
          tire.rotation.x = Math.PI / 2;
          tire.position.set(wx, 0.21, wz);
          const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 12), dbConcreteMat);
          rim.rotation.x = Math.PI / 2;
          rim.position.set(wx, 0.21, wz);
          jeepGroup.add(tire, rim);
        });
      });
      jeepGroup.add(jLower, jUpper, jWin, jBumper);
      jeepGroup.position.set(1.8, deckY + 0.26, 1.15);
      dragonBridgeGroup.add(jeepGroup);

      // White sedan near the right end of the bridge
      const whiteCar = new THREE.Group();
      const wcBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.38, 0.78), dbConcreteMat);
      wcBody.position.y = 0.30;
      const wcCabin = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.72), jeepWinMat);
      wcCabin.position.set(0.05, 0.62, 0);
      [-0.46, 0.46].forEach(wx => {
        [-0.38, 0.38].forEach(wz => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 14), jeepDarkMat);
          wh.rotation.x = Math.PI / 2;
          wh.position.set(wx, 0.18, wz);
          whiteCar.add(wh);
        });
      });
      whiteCar.add(wcBody, wcCabin);
      whiteCar.position.set(12.2, deckY + 0.26, 1.10);
      dragonBridgeGroup.add(whiteCar);

      dragonBridgeGroup.position.set(-29.5, -1.7, 6.5);
      dragonBridgeGroup.rotation.y = Math.PI / 2;
      scene.add(dragonBridgeGroup);

      // SUN WORLD DA NANG DOWNTOWN (SUN WHEEL) 3D CARTOON LANDMARK
      const sunWorldComplex = new THREE.Group();
      const swWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const swRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
      const swRoofMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.45 });
      const swStoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });
      const swGlassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, metalness: 0.25, roughness: 0.2 });

      // 1. Traditional Da Nang Downtown / Asia Park Base & Roofed Pavilions
      const baseWall = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.5, 3.4), swWhiteMat);
      baseWall.position.set(0, 0.75, 0);
      const stoneTrim = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.7, 3.55), swStoneMat);
      stoneTrim.position.set(0, 0.45, 0);
      sunWorldComplex.add(baseWall, stoneTrim);

      // Center traditional terracotta roofed hall
      const centerHall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 2.6), new THREE.MeshStandardMaterial({ color: 0x7c2d12 }));
      centerHall.position.set(0, 1.85, 0.2);

      const centerRoofGeo = new THREE.ConeGeometry(4.3, 1.05, 4);
      centerRoofGeo.rotateY(Math.PI / 4); // Xoay hình học trước để 4 cạnh song song với trục X, Z
      const centerRoof = new THREE.Mesh(centerRoofGeo, swRoofMat);
      centerRoof.scale.set(1.05, 1, 0.54); // Co giãn cân đối vừa khít thân nhà, không chạm 2 chòi bên
      centerRoof.position.set(0, 2.78, 0.2);
      sunWorldComplex.add(centerHall, centerRoof);

      // Left & Right 2-tier traditional Oriental pavilions
      [-4.8, 4.8].forEach(px => {
        const pav1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 2.2), swRedMat);
        pav1.position.set(px, 1.9, 0.2);
        const roof1 = new THREE.Mesh(new THREE.ConeGeometry(2.0, 0.75, 4), swRoofMat);
        roof1.rotation.y = Math.PI / 4;
        roof1.position.set(px, 2.55, 0.2);
        const pav2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 1.5), swRedMat);
        pav2.position.set(px, 3.1, 0.2);
        const roof2 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.65, 4), swRoofMat);
        roof2.rotation.y = Math.PI / 4;
        roof2.position.set(px, 3.65, 0.2);
        sunWorldComplex.add(pav1, roof1, pav2, roof2);
      });

      // 2. Tall White A-Frame Truss Support Structure
      const hubY = 10.6;
      [-0.55, 0.55].forEach(tz => {
        [-1, 1].forEach(side => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 10.2, 12), swWhiteMat);
          leg.position.set(side * 2.15, 6.0, tz);
          leg.rotation.z = side * 0.41;
          sunWorldComplex.add(leg);
        });
        const centerMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 9.2, 12), swWhiteMat);
        centerMast.position.set(0, 6.0, tz);
        sunWorldComplex.add(centerMast);

        // Horizontal truss crossbars
        [
          [3.6, 6.4],
          [5.5, 4.7],
          [7.3, 3.1],
          [8.9, 1.6]
        ].forEach(([by, bw]) => {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, bw, 10), swWhiteMat);
          bar.rotation.z = Math.PI / 2;
          bar.position.set(0, by, tz);
          sunWorldComplex.add(bar);
        });
      });

      // 3. Stationary "SUN WORLD - THE WORLD OF WOW" 3D Signboard at the Center Hub
      const swCanvas = document.createElement('canvas');
      swCanvas.width = 512;
      swCanvas.height = 192;
      const swCtx = swCanvas.getContext('2d');
      swCtx.fillStyle = '#ffffff';
      swCtx.fillRect(0, 0, 512, 192);
      swCtx.strokeStyle = '#e2e8f0';
      swCtx.lineWidth = 8;
      swCtx.strokeRect(4, 4, 504, 184);
      // Red "SUN W RLD" + Golden Sun Emblem in the "O"
      swCtx.fillStyle = '#dc2626';
      swCtx.font = '900 72px Inter, sans-serif';
      swCtx.textAlign = 'left';
      swCtx.fillText('SUN W', 26, 102);
      swCtx.fillText('RLD', 338, 102);
      // Glowing Sun Circle for the "O"
      swCtx.fillStyle = '#facc15';
      swCtx.beginPath();
      swCtx.arc(298, 76, 32, 0, Math.PI * 2);
      swCtx.fill();
      swCtx.fillStyle = '#ea580c';
      swCtx.beginPath();
      swCtx.arc(298, 76, 19, 0, Math.PI * 2);
      swCtx.fill();
      // Subtitle "THE WORLD OF WOW"
      swCtx.fillStyle = '#b91c1c';
      swCtx.font = '800 28px Inter, sans-serif';
      swCtx.textAlign = 'center';
      swCtx.fillText('THE WORLD OF WOW', 256, 154);
      const swSignTex = new THREE.CanvasTexture(swCanvas);

      const swSignMesh = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.45, 0.22),
        [swWhiteMat, swWhiteMat, swWhiteMat, swWhiteMat, new THREE.MeshBasicMaterial({ map: swSignTex }), swWhiteMat]
      );
      swSignMesh.position.set(0, hubY - 0.85, 0.82);
      sunWorldComplex.add(swSignMesh);

      // 4. Rotating Giant Multi-Ring Wheel + 24 Spokes + 24 Upright Red Gondola Cabins
      ferrisWheelGroup = new THREE.Group();
      ferrisWheelGroup.position.set(0, hubY, 0);

      const hubAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.35, 20), swWhiteMat);
      hubAxle.rotation.x = Math.PI / 2;
      ferrisWheelGroup.add(hubAxle);

      const outerRadius = 7.4;
      // Double outer structural rims (front & back)
      [-0.26, 0.26].forEach(rz => {
        const outerRim = new THREE.Mesh(new THREE.TorusGeometry(outerRadius, 0.14, 12, 64), swWhiteMat);
        outerRim.position.z = rz;
        ferrisWheelGroup.add(outerRim);
      });
      // 3 Concentric Inner White Rings (matching Sun Wheel Da Nang)
      [5.6, 3.8, 2.1].forEach(ir => {
        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(ir, 0.08, 10, 48), swWhiteMat);
        ferrisWheelGroup.add(innerRing);
      });

      // 24 Radial White Spokes & 24 Red-and-White Gondola Cabins
      window.sunWheelCabins = [];
      const numCabins = 24;
      for (let g = 0; g < numCabins; g++) {
        const ang = (g / numCabins) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, outerRadius * 2, 8), swWhiteMat);
        spoke.rotation.z = ang;
        if (g < numCabins / 2) {
          ferrisWheelGroup.add(spoke);
        }

        const cabinHolder = new THREE.Group();
        const cDist = outerRadius + 0.42;
        cabinHolder.position.set(Math.cos(ang) * cDist, Math.sin(ang) * cDist, 0);

        // Hanger bar + White top cap + Light-blue window band + Red rounded lower body
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8), swWhiteMat);
        hanger.position.y = 0.22;
        const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 14), swWhiteMat);
        topCap.position.y = 0.10;
        const winBand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.20, 14), swGlassMat);
        winBand.position.y = -0.05;
        const redBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.26, 14), swRedMat);
        redBody.position.y = -0.26;
        cabinHolder.add(hanger, topCap, winBand, redBody);

        ferrisWheelGroup.add(cabinHolder);
        window.sunWheelCabins.push(cabinHolder);
      }

      sunWorldComplex.add(ferrisWheelGroup);
      sunWorldComplex.position.set(26, -1.7, -28);
      sunWorldComplex.rotation.y = -0.58;
      scene.add(sunWorldComplex);

      // 3D SCULPTED MATTE-CLAY SUN WITH BEVELED WAYFARER SUNGLASSES, WHITE D-SMILE & THICK 3D WAVY FLAMES (Image 2 style)
      balloonMesh = new THREE.Group();

      const sunYellowMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.36,
        metalness: 0.04,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.12
      });
      const flameOrangeMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.38,
        metalness: 0.04,
        emissive: 0xea580c,
        emissiveIntensity: 0.10
      });
      const flameDeepOrangeMat = new THREE.MeshStandardMaterial({
        color: 0xea580c,
        roughness: 0.40,
        metalness: 0.04
      });
      const smileWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.32,
        metalness: 0.02
      });
      const frameMatteBlackMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.42,
        metalness: 0.08
      });
      const lensMatteDarkMat = new THREE.MeshStandardMaterial({
        color: 0x27272a,
        roughness: 0.35,
        metalness: 0.12
      });

      // 1. Plump 3D Sculpted Golden-Yellow Sun Cushion Body (NO 2D sticker or black outline!)
      const sunCoreSphere = new THREE.Mesh(new THREE.SphereGeometry(2.65, 48, 48), sunYellowMat);
      sunCoreSphere.scale.set(1.0, 1.0, 0.58);
      sunCoreSphere.castShadow = true;
      sunCoreSphere.receiveShadow = true;
      balloonMesh.add(sunCoreSphere);

      // 2. 3D Sculpted D-Shaped Matte-White Smile with a Beveled Golden Lip Rim (no black lines, no tooth lines)
      const lipRimShape = new THREE.Shape();
      lipRimShape.moveTo(-1.52, -0.18);
      lipRimShape.quadraticCurveTo(0, -0.34, 1.52, -0.18);
      lipRimShape.bezierCurveTo(1.32, -1.78, -1.32, -1.78, -1.52, -0.18);
      const lipRimGeo = new THREE.ExtrudeGeometry(lipRimShape, {
        depth: 0.32,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.10,
        bevelSegments: 5
      });
      const lipRimMesh = new THREE.Mesh(lipRimGeo, sunYellowMat);
      lipRimMesh.position.set(0, -0.06, 1.18);
      balloonMesh.add(lipRimMesh);

      const smileShape = new THREE.Shape();
      smileShape.moveTo(-1.38, -0.22);
      smileShape.quadraticCurveTo(0, -0.36, 1.38, -0.22);
      smileShape.bezierCurveTo(1.18, -1.62, -1.18, -1.62, -1.38, -0.22);
      const smileGeo = new THREE.ExtrudeGeometry(smileShape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 4
      });
      const smileMesh = new THREE.Mesh(smileGeo, smileWhiteMat);
      smileMesh.position.set(0, -0.06, 1.24);
      balloonMesh.add(smileMesh);

      // 3. 3D Sculpted Beveled Matte-Black Wayfarer Sunglasses (with recessed lenses, no 2D glare bars)
      function createWayfarerLensSide(isRight) {
        const dir = isRight ? 1 : -1;
        const sideGroup = new THREE.Group();

        // Outer beveled frame polygon matching Image 2's angled Wayfarer silhouette
        const fShape = new THREE.Shape();
        fShape.moveTo(dir * 0.20, 0.68);
        fShape.lineTo(dir * 1.38, 0.72);
        fShape.lineTo(dir * 2.02, 0.56);
        fShape.lineTo(dir * 1.98, 0.08);
        fShape.lineTo(dir * 1.68, -0.46);
        fShape.lineTo(dir * 0.46, -0.44);
        fShape.lineTo(dir * 0.18, 0.12);
        fShape.closePath();

        // Inner cutout hole so the frame is a true 3D raised rim around the recessed lens
        const holePath = new THREE.Path();
        holePath.moveTo(dir * 0.38, 0.50);
        holePath.lineTo(dir * 1.34, 0.53);
        holePath.lineTo(dir * 1.80, 0.40);
        holePath.lineTo(dir * 1.76, 0.08);
        holePath.lineTo(dir * 1.52, -0.28);
        holePath.lineTo(dir * 0.58, -0.27);
        holePath.lineTo(dir * 0.35, 0.12);
        holePath.closePath();
        fShape.holes.push(holePath);

        const frameGeo = new THREE.ExtrudeGeometry(fShape, {
          depth: 0.34,
          bevelEnabled: true,
          bevelThickness: 0.08,
          bevelSize: 0.06,
          bevelSegments: 4
        });
        const frameMesh = new THREE.Mesh(frameGeo, frameMatteBlackMat);
        frameMesh.castShadow = true;
        sideGroup.add(frameMesh);

        // Recessed matte dark lens plate inside the frame
        const lShape = new THREE.Shape();
        lShape.moveTo(dir * 0.34, 0.54);
        lShape.lineTo(dir * 1.36, 0.57);
        lShape.lineTo(dir * 1.84, 0.43);
        lShape.lineTo(dir * 1.80, 0.06);
        lShape.lineTo(dir * 1.55, -0.32);
        lShape.lineTo(dir * 0.55, -0.31);
        lShape.lineTo(dir * 0.32, 0.12);
        lShape.closePath();

        const lensGeo = new THREE.ExtrudeGeometry(lShape, {
          depth: 0.24,
          bevelEnabled: true,
          bevelThickness: 0.03,
          bevelSize: 0.03,
          bevelSegments: 2
        });
        const lensMesh = new THREE.Mesh(lensGeo, lensMatteDarkMat);
        lensMesh.position.z = 0.02;
        sideGroup.add(lensMesh);

        return sideGroup;
      }

      const glassesGroup = new THREE.Group();
      glassesGroup.add(createWayfarerLensSide(false));
      glassesGroup.add(createWayfarerLensSide(true));

      // Sculpted center bridge bar connecting left and right frames
      const bridgeShape = new THREE.Shape();
      bridgeShape.moveTo(-0.30, 0.56);
      bridgeShape.quadraticCurveTo(0, 0.64, 0.30, 0.56);
      bridgeShape.lineTo(0.26, 0.28);
      bridgeShape.quadraticCurveTo(0, 0.34, -0.26, 0.28);
      bridgeShape.closePath();
      const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
        depth: 0.32,
        bevelEnabled: true,
        bevelThickness: 0.07,
        bevelSize: 0.05,
        bevelSegments: 3
      });
      const bridgeMesh = new THREE.Mesh(bridgeGeo, frameMatteBlackMat);
      glassesGroup.add(bridgeMesh);

      glassesGroup.position.set(0, 0.32, 1.36);
      balloonMesh.add(glassesGroup);

      // 4. Chunky 3D Sculpted Wavy Solar Flames with Thick Extruded Side Walls & Raised Orange Inner Flames
      function createSculpted3DFlame(scaleLen = 1.0, flipDir = 1) {
        const fGroup = new THREE.Group();

        // Thick golden-yellow S-curve flame body
        const outerShape = new THREE.Shape();
        outerShape.moveTo(-0.68 * flipDir, -0.15);
        outerShape.bezierCurveTo(-0.92 * flipDir, 0.72, -0.12 * flipDir, 1.48 * scaleLen, -0.44 * flipDir, 2.38 * scaleLen);
        outerShape.bezierCurveTo(0.32 * flipDir, 2.02 * scaleLen, 0.96 * flipDir, 1.08 * scaleLen, 0.64 * flipDir, -0.15);
        outerShape.closePath();

        const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
          depth: 0.58,
          bevelEnabled: true,
          bevelThickness: 0.14,
          bevelSize: 0.10,
          bevelSegments: 4
        });
        const outerMesh = new THREE.Mesh(outerGeo, sunYellowMat);
        outerMesh.position.z = -0.29;
        outerMesh.castShadow = true;
        outerMesh.receiveShadow = true;
        fGroup.add(outerMesh);

        // Raised sculpted orange inner flame tongue nestled on the front face
        const innerShape = new THREE.Shape();
        innerShape.moveTo(-0.36 * flipDir, 0.02);
        innerShape.bezierCurveTo(-0.56 * flipDir, 0.62, -0.04 * flipDir, 1.16 * scaleLen, -0.26 * flipDir, 1.76 * scaleLen);
        innerShape.bezierCurveTo(0.22 * flipDir, 1.42 * scaleLen, 0.56 * flipDir, 0.78 * scaleLen, 0.34 * flipDir, 0.02);
        innerShape.closePath();

        const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
          depth: 0.42,
          bevelEnabled: true,
          bevelThickness: 0.10,
          bevelSize: 0.07,
          bevelSegments: 3
        });
        const innerMesh = new THREE.Mesh(innerGeo, flameOrangeMat);
        innerMesh.position.z = -0.06;
        innerMesh.castShadow = true;
        fGroup.add(innerMesh);

        return fGroup;
      }

      window.sunFlameTongues = [];
      const numMainFlames = 12;
      for (let i = 0; i < numMainFlames; i++) {
        const baseAng = (i / numMainFlames) * Math.PI * 2;
        const mainPivot = new THREE.Group();
        mainPivot.rotation.z = baseAng;
        const mainFlame = createSculpted3DFlame(i % 2 === 0 ? 1.10 : 0.94, i % 3 === 0 ? -1 : 1);
        mainFlame.position.set(0, 2.15, 0);
        mainPivot.add(mainFlame);
        balloonMesh.add(mainPivot);
        window.sunFlameTongues.push({
          pivot: mainPivot,
          flame: mainFlame,
          baseAng,
          phase: i * 0.85,
          speed: 5.4,
          amp: 0.18
        });

        // Secondary Offset Deep-Orange 3D Flame Tongue layered slightly behind
        const subAng = baseAng + (Math.PI / numMainFlames);
        const subPivot = new THREE.Group();
        subPivot.rotation.z = subAng;
        subPivot.position.z = -0.38;

        const subShape = new THREE.Shape();
        subShape.moveTo(-0.46, -0.10);
        subShape.bezierCurveTo(-0.62, 0.55, -0.08, 1.15, -0.28, 1.78);
        subShape.bezierCurveTo(0.24, 1.45, 0.65, 0.82, 0.46, -0.10);
        subShape.closePath();
        const subGeo = new THREE.ExtrudeGeometry(subShape, {
          depth: 0.46,
          bevelEnabled: true,
          bevelThickness: 0.11,
          bevelSize: 0.08,
          bevelSegments: 3
        });
        const subMesh = new THREE.Mesh(subGeo, flameDeepOrangeMat);
        subMesh.position.z = -0.23;
        const subFlame = new THREE.Group();
        subFlame.add(subMesh);
        subFlame.position.set(0, 2.08, 0);
        subPivot.add(subFlame);
        balloonMesh.add(subPivot);
        window.sunFlameTongues.push({
          pivot: subPivot,
          flame: subFlame,
          baseAng: subAng,
          phase: i * 1.15 + 1.4,
          speed: 6.8,
          amp: 0.22
        });
      }

      balloonMesh.position.set(-8, 9.5, -31);
      balloonMesh.rotation.y = 0.22;
      scene.add(balloonMesh);

      // 3D BÁN ĐẢO SƠN TRÀ DIORAMA (Sơn trà.jpg) AT THE (+X, +Z) CORNER REPLACING THE YELLOW BLOCK
      const sonTraGroup = new THREE.Group();

      const stSeaMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.22, metalness: 0.1 });
      const stFoamMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
      const stSandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 });
      const stRoadMat = new THREE.MeshStandardMaterial({ color: 0x78828c, roughness: 0.55 });
      const stWhiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      const stRailWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 });
      const stRailTopMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.45 });
      const stDarkMtnMat = new THREE.MeshStandardMaterial({ color: 0x1e4d3b, roughness: 0.65 });
      const stMidMtnMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.6 });
      const stLightHillMat = new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.55 });
      const stFoliageMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.5 });
      const stRockCliffMat = new THREE.MeshStandardMaterial({ color: 0xa89f78, roughness: 0.6 });

      // 1. Deep-Blue Ocean Bay on the Left + White Sea Foam Streaks + Curved Golden Sandy Beach
      const seaBay = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, 0.22, 36), stSeaMat);
      seaBay.scale.set(1.15, 1, 0.85);
      seaBay.position.set(-6.8, 0.12, 1.2);
      sonTraGroup.add(seaBay);

      // White horizontal wave foam streaks on the bay (matching Sơn trà.jpg)
      [
        [-7.5, 4.2, 4.6],
        [-5.2, 2.6, 5.4],
        [-8.8, 1.0, 3.8],
        [-6.0, -0.8, 4.8]
      ].forEach(([wx, wz, wlen]) => {
        const wave = new THREE.Mesh(new THREE.BoxGeometry(wlen, 0.05, 0.22), stFoamMat);
        wave.position.set(wx, 0.24, wz);
        sonTraGroup.add(wave);
      });

      // Curved Golden Sandy Shoreline Strip between the sea bay and the green hills
      const sandBeach = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 12.2, 0.28, 32), stSandMat);
      sandBeach.scale.set(1.15, 1, 0.35);
      sandBeach.position.set(-6.2, 0.16, -3.2);
      sonTraGroup.add(sandBeach);

      // 2. Iconic Coastal Highway / Overpass Road Leading Straight Into Son Tra Peninsula
      const roadLen = 19.5;
      const roadDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.75, roadLen), stRoadMat);
      roadDeck.position.set(0.6, 0.55, 2.2);
      roadDeck.castShadow = true;
      roadDeck.receiveShadow = true;
      sonTraGroup.add(roadDeck);

      // Bold White Center & Side Highway Markings (matching the perspective road in Sơn trà.jpg)
      for (let rz = -6.2; rz <= 10.2; rz += 3.2) {
        const centerDash = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 1.95), stWhiteLineMat);
        centerDash.position.set(0.6, 0.94, rz);
        const leftDash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 1.75), stWhiteLineMat);
        leftDash.position.set(-1.65, 0.94, rz);
        const rightDash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 1.75), stWhiteLineMat);
        rightDash.position.set(2.85, 0.94, rz);
        sonTraGroup.add(centerDash, leftDash, rightDash);
      }

      // Brown Wooden/Stone Side Guardrails along Both Edges of the Coastal Road
      [-2.15, 3.35].forEach(rx => {
        const railWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, roadLen), stRailWoodMat);
        railWall.position.set(rx, 1.15, 2.2);
        const railCap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, roadLen), stRailTopMat);
        railCap.position.set(rx, 1.46, 2.2);
        sonTraGroup.add(railWall, railCap);
      });

      // 3. Multi-Layered Green Mountain Range & Steep Right-Side Rocky Cliff (matching Sơn trà.jpg)
      const mountainSpecs = [
        // Background rolling green peaks (left to center-back)
        { x: -11.5, z: -6.8, r: 5.2, h: 6.8, mat: stLightHillMat, scaleX: 1.3, scaleZ: 0.9 },
        { x: -5.4,  z: -8.2, r: 6.4, h: 9.2, mat: stMidMtnMat,    scaleX: 1.4, scaleZ: 0.95 },
        { x: 1.2,   z: -8.8, r: 6.0, h: 8.4, mat: stLightHillMat, scaleX: 1.3, scaleZ: 0.9 },
        // Steep Dark-Emerald Mountain Slopes on the Right Side of the Road
        { x: 6.8,   z: -4.2, r: 6.8, h: 11.8, mat: stDarkMtnMat,  scaleX: 1.25, scaleZ: 1.15 },
        { x: 9.5,   z: 1.5,  r: 6.2, h: 13.5, mat: stDarkMtnMat,  scaleX: 1.2,  scaleZ: 1.25 },
        { x: 5.8,   z: 2.8,  r: 4.5, h: 7.6,  mat: stMidMtnMat,   scaleX: 1.15, scaleZ: 1.1 }
      ];
      mountainSpecs.forEach((m) => {
        const peak = new THREE.Mesh(new THREE.ConeGeometry(m.r, m.h, 7), m.mat);
        peak.scale.set(m.scaleX, 1, m.scaleZ);
        peak.position.set(m.x, m.h / 2 - 0.2, m.z);
        peak.rotation.y = 0.4;
        peak.castShadow = true;
        peak.receiveShadow = true;
        sonTraGroup.add(peak);
      });

      // Steep Tan/Beige Rocky Cliff Face on the Far Right (matching right edge of Sơn trà.jpg)
      const cliffRock = new THREE.Mesh(new THREE.ConeGeometry(4.8, 14.8, 6), stRockCliffMat);
      cliffRock.scale.set(0.95, 1, 1.35);
      cliffRock.position.set(11.2, 7.0, 5.2);
      cliffRock.rotation.z = 0.12;
      cliffRock.castShadow = true;
      sonTraGroup.add(cliffRock);

      // 4. Rounded Green Coastal Bushes & Forest Canopy Clusters (left and right of the road & along the hills)
      const bushSpecs = [
        // Foreground left bushes by the sea & road
        [-4.2, 0.9, 6.8, 1.65], [-3.4, 1.2, 4.8, 1.85], [-5.2, 0.8, 8.2, 1.45],
        // Foreground right bushes at the base of the cliff
        [4.8, 1.1, 7.2, 1.75], [5.8, 1.4, 5.0, 1.95], [4.4, 0.9, 9.0, 1.45],
        // Midground forest domes along the base of the back mountains
        [-8.5, 1.5, -4.5, 2.1], [-5.8, 1.8, -5.2, 2.4], [-2.5, 1.6, -5.5, 2.2],
        [0.8, 1.5, -5.8, 2.0], [3.5, 1.8, -4.5, 2.2]
      ];
      bushSpecs.forEach(([bx, by, bz, br], idx) => {
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(br, 14, 14),
          idx % 2 === 0 ? stFoliageMat : stLightHillMat
        );
        bush.scale.set(1.15, 0.82, 1.05);
        bush.position.set(bx, by, bz);
        bush.castShadow = true;
        sonTraGroup.add(bush);
      });

      sonTraGroup.position.set(39.5, -1.7, 36.5);
      sonTraGroup.rotation.y = -Math.PI * 0.74;
      scene.add(sonTraGroup);
    }

    function updateCameraTransform() {
      if (!camera) return;
      const r = camRadius * state.zoomFactor;
      const x = camTarget.x + r * Math.sin(camPhi) * Math.sin(camTheta);
      const y = camTarget.y + r * Math.cos(camPhi);
      const z = camTarget.z + r * Math.sin(camPhi) * Math.cos(camTheta);
      camera.position.set(x, y, z);
      camera.lookAt(camTarget);
    }

    function applyCameraPreset(mode) {
      state.cameraMode = mode;
      if (mode === 0) {
        camTheta = Math.PI * 0.22;
        camPhi = 0.72;
        camRadius = 45;
        camTarget.set(0, 1.0, 0);
      } else if (mode === 1) {
        camTheta = Math.PI * 0.25;
        camPhi = 0.82;
        camRadius = 60;
        camTarget.set(0, 1.8, 0);
      } else if (mode === 2) {
        const p = state.players[state.currentPlayerIndex];
        if (p) {
          const pos = getTilePosition(p.position);
          camTarget.set(pos.x * 0.65, 1.2, pos.z * 0.65);
          camRadius = 31;
          camPhi = 0.68;
        }
      } else {
        camTheta = 0;
        camPhi = 0.28;
        camRadius = 52;
        camTarget.set(0, 0, 0);
      }
      updateCameraTransform();
    }

    function syncTokenPositions() {
      const offsets = [
        { dx: -0.68, dz: -0.68 },
        { dx: 0.68, dz: -0.68 },
        { dx: -0.68, dz: 0.68 },
        { dx: 0.68, dz: 0.68 }
      ];
      const studySeats = window.STUDY_ROOM_SEATS || [
        { dx: -0.28, dz: -0.14 },
        { dx:  0.78, dz: -0.14 },
        { dx: -0.28, dz:  0.78 },
        { dx:  0.78, dz:  0.78 }
      ];
      const visitorOffsets = [
        { dx: -1.16, dz: -0.70 },
        { dx: -1.16, dz:  0.25 },
        { dx: -1.16, dz:  1.16 },
        { dx:  0.10, dz:  1.22 }
      ];

      // Danh sách người chơi đang rớt môn (ngồi học bài trong phòng #10)
      const studyingPlayers = state.players.filter(pl => !pl.bankrupt && pl.position === 10 && pl.inJail);
      const visitingTile10Players = state.players.filter(pl => !pl.bankrupt && pl.position === 10 && !pl.inJail);

      state.players.forEach((p, idx) => {
        const mesh = tokenGroups[idx];
        if (!mesh) return;
        mesh.visible = !p.bankrupt;
        const pos = getTilePosition(p.position);

        if (!p.bankrupt && p.position === 10 && p.inJail) {
          // Ngồi ngay ngắn tại bàn học hướng mặt lên bảng xanh
          const seatIdx = Math.max(0, studyingPlayers.findIndex(sp => sp.id === p.id)) % studySeats.length;
          const seat = studySeats[seatIdx];
          mesh.scale.set(0.56, 0.56, 0.56);
          mesh.position.set(pos.x + seat.dx, 0.68, pos.z + seat.dz);
          mesh.rotation.set(0.10, Math.PI, 0);
          mesh.userData.isStudying = true;
          mesh.userData.studyBaseY = 0.68;
          return;
        }

        // Trạng thái đứng bình thường trên bàn cờ
        mesh.scale.set(0.82, 0.82, 0.82);
        mesh.rotation.x = 0;
        mesh.rotation.z = 0;
        mesh.userData.isStudying = false;

        if (!p.bankrupt && p.position === 10 && !p.inJail) {
          // Chỉ ghé thăm ô #10 -> đứng gọn ngoài hành lang bên trái/đáy, không đè vào bàn học
          const vIdx = Math.max(0, visitingTile10Players.findIndex(vp => vp.id === p.id)) % visitorOffsets.length;
          const vOff = visitorOffsets[vIdx];
          mesh.position.set(pos.x + vOff.dx, 0.58, pos.z + vOff.dz);
          mesh.rotation.y = pos.rotY - Math.PI / 2;
          return;
        }

        const sameTilePlayers = state.players.filter(other => !other.bankrupt && other.position === p.position);
        const off = sameTilePlayers.length > 1 ? offsets[idx] : { dx: 0, dz: 0 };
        mesh.position.set(pos.x + off.dx, 0.35, pos.z + off.dz);
        mesh.rotation.y = pos.rotY - Math.PI / 2;
      });
    }

    function createSignTexture(mainText, subText, mainColor = '#dc2626', bgColor = '#ffffff') {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 250, 122);
      ctx.fillStyle = mainColor;
      ctx.font = '900 58px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(mainText, 128, subText ? 68 : 82);
      if (subText) {
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 28px Inter, sans-serif';
        ctx.fillText(subText, 128, 108);
      }
      return new THREE.CanvasTexture(c);
    }

    function createWindowFacadeTexture(rows = 3, cols = 4, wallColor = '#f8fafc', stripeColor = null) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = wallColor;
      ctx.fillRect(0, 0, 256, 256);
      if (stripeColor) {
        ctx.fillStyle = stripeColor;
        ctx.fillRect(0, 0, 256, 22);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, 22, 256, 14);
      }
      const padX = 20, padY = 44;
      const cellW = (256 - padX * 2) / cols;
      const cellH = (256 - padY - 20) / rows;
      for (let r = 0; r < rows; r++) {
        for (let cl = 0; cl < cols; cl++) {
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(padX + cl * cellW + 6, padY + r * cellH + 6, cellW - 12, cellH - 12);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3;
          ctx.strokeRect(padX + cl * cellW + 6, padY + r * cellH + 6, cellW - 12, cellH - 12);
        }
      }
      return new THREE.CanvasTexture(c);
    }

    function createLevelBadgeTexture(levelText, ownerColor = '#e11d48', subLabel = '', isUpgraded = false) {
      const W = 256, H = 112;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, W, H);

      // Nhãn bo tròn nổi bật hiển thị số LV trên nóc tòa nhà
      const pad = 8;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, 26);
      ctx.fillStyle = ownerColor;
      ctx.fill();
      ctx.lineWidth = isUpgraded ? 9 : 6;
      ctx.strokeStyle = isUpgraded ? '#fde047' : '#ffffff';
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 54px Inter, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      const mainY = subLabel ? 46 : H / 2 + 2;
      ctx.strokeText(levelText, W / 2, mainY);
      ctx.fillStyle = isUpgraded ? '#fef08a' : '#ffffff';
      ctx.fillText(levelText, W / 2, mainY);

      if (subLabel) {
        ctx.font = '800 22px Inter, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(subLabel, W / 2, 84);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    }

    function createGateStoneTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      // Terracotta granite stone color from Cổng trường.jpg
      ctx.fillStyle = '#b07d6b';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#d6b4a7';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 248);

      // Left Korean flag & Right Vietnam flag
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(52, 20, 48, 32);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(52, 20, 48, 32);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(76, 36, 9, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.arc(76, 36, 9, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(156, 20, 48, 32);
      ctx.strokeRect(156, 20, 48, 32);
      ctx.fillStyle = '#facc15';
      ctx.font = '900 22px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', 180, 44);

      // Giant VKU Tricolor Logo
      ctx.font = '900 72px Inter, sans-serif';
      ctx.fillStyle = '#dc2626';
      ctx.fillText('V', 82, 122);
      ctx.fillStyle = '#facc15';
      ctx.fillText('K', 128, 122);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillText('U', 176, 122);

      // Golden arc under VKU
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(64, 134);
      ctx.quadraticCurveTo(128, 122, 192, 134);
      ctx.stroke();

      // University titles
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 16px Inter, sans-serif';
      ctx.fillText('TRƯỜNG ĐẠI HỌC', 128, 162);
      ctx.font = '900 14px Inter, sans-serif';
      ctx.fillText('CNTT & TRUYỀN THÔNG VIỆT - HÀN', 128, 182);
      ctx.fillStyle = '#fde047';
      ctx.font = '800 14px Inter, sans-serif';
      ctx.fillText('한-베정보통신기술대학교', 128, 204);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 13px Inter, sans-serif';
      ctx.fillText('Vietnam - Korea University of ICT', 128, 224);
      return new THREE.CanvasTexture(c);
    }

    // Build custom 3D architectural model for the uploaded VKU campus images
    function buildVKUCampus3DModel(tile) {
      const bld = new THREE.Group();
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const creamMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.45 });
      const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.25, roughness: 0.2 });
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
      const facadeMat = new THREE.MeshStandardMaterial({
        map: createWindowFacadeTexture(3, 4, '#f8fafc', '#dc2626'),
        roughness: 0.4
      });

      if (tile.id === 1) {
        // KHU A (Khu A.jpg): Exact color-accurate 3D model matching Khu A.jpg
        const aWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
        const aShadeMat = new THREE.MeshStandardMaterial({ color: 0x93a3b1, roughness: 0.48 });
        const aRedMat = new THREE.MeshStandardMaterial({ color: 0xd92b2b, roughness: 0.38 });
        const aYellowMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.4 });
        const aBlueMat = new THREE.MeshStandardMaterial({ color: 0x18458b, roughness: 0.42 });
        const aGreenRoofMat = new THREE.MeshStandardMaterial({ color: 0x1f9d6e, roughness: 0.42 });
        const aStepMat = new THREE.MeshStandardMaterial({ color: 0x9c5243, roughness: 0.5 });

        // 1. Two-Tone Curved Courtyard Plaza (Grey outer ring + Warm Beige inner semicircle with grid lines)
        const courtCanvas = document.createElement('canvas');
        courtCanvas.width = 256;
        courtCanvas.height = 128;
        const ccCtx = courtCanvas.getContext('2d');
        ccCtx.fillStyle = '#8c9398';
        ccCtx.fillRect(0, 0, 256, 128);
        ccCtx.fillStyle = '#cbc5b9';
        ccCtx.beginPath();
        ccCtx.ellipse(128, 18, 106, 92, 0, 0, Math.PI);
        ccCtx.fill();
        ccCtx.strokeStyle = '#475569';
        ccCtx.lineWidth = 2.5;
        for (let x = 16; x <= 240; x += 32) {
          ccCtx.beginPath(); ccCtx.moveTo(128 + (x - 128) * 0.55, 0); ccCtx.lineTo(x, 128); ccCtx.stroke();
        }
        for (let y = 28; y <= 128; y += 32) {
          ccCtx.beginPath(); ccCtx.moveTo(0, y); ccCtx.lineTo(256, y); ccCtx.stroke();
        }
        const courtPlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(courtCanvas), roughness: 0.52 })
        );
        courtPlaza.position.y = 0.04;
        bld.add(courtPlaza);

        // 2. Central White Tower with Red Top Cap, Royal-Blue Horizontal Stripe & Red-Rimmed Grid Circular Window
        const towerCanvas = document.createElement('canvas');
        towerCanvas.width = 256;
        towerCanvas.height = 256;
        const twCtx = towerCanvas.getContext('2d');
        twCtx.fillStyle = '#f8fafc';
        twCtx.fillRect(0, 0, 256, 256);
        // Top Red roofline cap
        twCtx.fillStyle = '#d92b2b';
        twCtx.fillRect(0, 0, 256, 22);
        // Horizontal Royal-Blue band across the middle of the tower
        twCtx.fillStyle = '#18458b';
        twCtx.fillRect(0, 148, 256, 28);
        twCtx.strokeStyle = '#1e293b';
        twCtx.lineWidth = 4;
        twCtx.strokeRect(0, 148, 256, 28);

        // Large Red-Rimmed Circular Window with Sky-Blue Glass & White Grid Mullions
        twCtx.save();
        twCtx.beginPath();
        twCtx.arc(128, 128, 76, 0, Math.PI * 2);
        twCtx.fillStyle = '#7cc4e8';
        twCtx.fill();
        twCtx.clip();
        // Diagonal light reflection on glass
        twCtx.fillStyle = '#bae6fd';
        twCtx.beginPath();
        twCtx.moveTo(60, 190); twCtx.lineTo(145, 55); twCtx.lineTo(185, 55); twCtx.lineTo(100, 190);
        twCtx.fill();
        // White & dark window grid bars inside circle
        twCtx.strokeStyle = '#1e293b';
        twCtx.lineWidth = 4;
        [92, 128, 164].forEach(gx => {
          twCtx.beginPath(); twCtx.moveTo(gx, 48); twCtx.lineTo(gx, 208); twCtx.stroke();
        });
        [106, 152].forEach(gy => {
          twCtx.beginPath(); twCtx.moveTo(48, gy); twCtx.lineTo(208, gy); twCtx.stroke();
        });
        twCtx.restore();

        // Thick Red Circular Frame Ring around the window
        twCtx.strokeStyle = '#d92b2b';
        twCtx.lineWidth = 14;
        twCtx.beginPath();
        twCtx.arc(128, 128, 76, 0, Math.PI * 2);
        twCtx.stroke();
        twCtx.strokeStyle = '#1e293b';
        twCtx.lineWidth = 3.5;
        twCtx.beginPath();
        twCtx.arc(128, 128, 83, 0, Math.PI * 2);
        twCtx.stroke();

        const towerFrontMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(towerCanvas), roughness: 0.38 });
        const centerTower = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.62, 0.44),
          [aWhiteMat, aWhiteMat, aRedMat, aWhiteMat, towerFrontMat, aWhiteMat]
        );
        centerTower.position.set(0, 0.80, -0.02);
        centerTower.castShadow = true;
        bld.add(centerTower);

        // 3. Recessed Balcony Bays Flanking the Central Tower with Emerald-Green Sloped Roofs
        const balconyCanvas = document.createElement('canvas');
        balconyCanvas.width = 128;
        balconyCanvas.height = 256;
        const bcCtx = balconyCanvas.getContext('2d');
        bcCtx.fillStyle = '#8fa0ad';
        bcCtx.fillRect(0, 0, 128, 256);
        // Top Emerald-Green paneled skylight roof
        bcCtx.fillStyle = '#1f9d6e';
        bcCtx.fillRect(0, 0, 128, 52);
        bcCtx.strokeStyle = '#134e3a';
        bcCtx.lineWidth = 3;
        [32, 64, 96].forEach(bx => {
          bcCtx.beginPath(); bcCtx.moveTo(bx, 0); bcCtx.lineTo(bx, 52); bcCtx.stroke();
        });
        // Sky-blue upper fascia & Royal-blue mid band
        bcCtx.fillStyle = '#2574a9';
        bcCtx.fillRect(0, 52, 128, 20);
        bcCtx.fillStyle = '#18458b';
        bcCtx.fillRect(0, 142, 128, 24);
        // Balcony vertical metal railing bars
        bcCtx.strokeStyle = '#1e293b';
        bcCtx.lineWidth = 2.5;
        bcCtx.strokeRect(0, 114, 128, 28);
        for (let rx = 8; rx < 128; rx += 10) {
          bcCtx.beginPath(); bcCtx.moveTo(rx, 114); bcCtx.lineTo(rx, 142); bcCtx.stroke();
        }
        const balconyMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(balconyCanvas), roughness: 0.45 });

        [-0.37, 0.37].forEach(bx => {
          const balBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.56, 0.40),
            [aShadeMat, aShadeMat, aGreenRoofMat, aShadeMat, balconyMat, aShadeMat]
          );
          balBox.position.set(bx, 0.76, -0.06);
          bld.add(balBox);
        });

        // 4. Wide White U-Shaped Entrance Portico + 6-Panel Glass Doors + Terracotta Steps + Right Wheelchair Ramp
        // Back wall inside the portico with 6-panel sky-blue glass entrance doors
        const lobbyDoorCanvas = document.createElement('canvas');
        lobbyDoorCanvas.width = 256;
        lobbyDoorCanvas.height = 128;
        const ldCtx = lobbyDoorCanvas.getContext('2d');
        ldCtx.fillStyle = '#8e9eab';
        ldCtx.fillRect(0, 0, 256, 128);
        ldCtx.fillStyle = '#6eb8de';
        ldCtx.fillRect(24, 14, 208, 110);
        ldCtx.strokeStyle = '#1e293b';
        ldCtx.lineWidth = 4;
        ldCtx.strokeRect(24, 14, 208, 110);
        for (let dx = 24; dx <= 232; dx += 34.6) {
          ldCtx.beginPath(); ldCtx.moveTo(dx, 14); ldCtx.lineTo(dx, 124); ldCtx.stroke();
        }
        ldCtx.beginPath(); ldCtx.moveTo(24, 42); ldCtx.lineTo(232, 42); ldCtx.stroke();

        const lobbyBackMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.84, 0.44, 0.36),
          [aShadeMat, aShadeMat, aShadeMat, aShadeMat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(lobbyDoorCanvas), roughness: 0.35 }), aShadeMat]
        );
        lobbyBackMesh.position.set(0, 0.28, 0.04);
        bld.add(lobbyBackMesh);

        // Terracotta entrance steps & right-side wheelchair ramp with handrail inside portico
        const stepBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.34), aStepMat);
        stepBase.position.set(-0.04, 0.09, 0.22);
        const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.26), aWhiteMat);
        rampMesh.position.set(0.32, 0.13, 0.26);
        rampMesh.rotation.x = 0.22;
        const rampRail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.26), new THREE.MeshStandardMaterial({ color: 0x334155 }));
        rampRail.position.set(0.32, 0.19, 0.26);
        rampRail.rotation.x = 0.22;
        bld.add(stepBase, rampMesh, rampRail);

        // Wide White Portico Top Beam (with "LECTURE" on the beam & Giant Red "A" rising above the beam)
        const porticoBeamCanvas = document.createElement('canvas');
        porticoBeamCanvas.width = 512;
        porticoBeamCanvas.height = 96;
        const pbCtx = porticoBeamCanvas.getContext('2d');
        pbCtx.fillStyle = '#f8fafc';
        pbCtx.fillRect(0, 0, 512, 96);
        pbCtx.strokeStyle = '#1e293b';
        pbCtx.lineWidth = 5;
        pbCtx.strokeRect(2, 2, 508, 92);
        pbCtx.fillStyle = '#0f172a';
        pbCtx.font = '900 32px Inter, sans-serif';
        pbCtx.textAlign = 'center';
        pbCtx.fillText('LECTURE', 256, 48);

        const porticoTop = new THREE.Mesh(
          new THREE.BoxGeometry(1.02, 0.14, 0.34),
          [aWhiteMat, aWhiteMat, aWhiteMat, aShadeMat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(porticoBeamCanvas), roughness: 0.38 }), aWhiteMat]
        );
        porticoTop.position.set(0, 0.49, 0.25);
        porticoTop.castShadow = true;
        bld.add(porticoTop);

        // Giant 3D Red "A" Emblem rising above the portico top beam
        const aBadgeCanvas = document.createElement('canvas');
        aBadgeCanvas.width = 128;
        aBadgeCanvas.height = 128;
        const abCtx = aBadgeCanvas.getContext('2d');
        abCtx.fillStyle = '#f8fafc';
        abCtx.fillRect(0, 0, 128, 128);
        abCtx.font = '900 108px Inter, sans-serif';
        abCtx.textAlign = 'center';
        abCtx.lineWidth = 12;
        abCtx.strokeStyle = '#0f172a';
        abCtx.strokeText('A', 64, 108);
        abCtx.fillStyle = '#e02b2b';
        abCtx.fillText('A', 64, 108);
        const aLetterMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.18, 0.05),
          [aRedMat, aRedMat, aRedMat, aRedMat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(aBadgeCanvas) }), aRedMat]
        );
        aLetterMesh.position.set(0, 0.60, 0.405);
        bld.add(aLetterMesh);

        // Left & Right White Portico Piers
        [-0.45, 0.45].forEach(px => {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.34), aWhiteMat);
          pier.position.set(px, 0.25, 0.25);
          pier.castShadow = true;
          bld.add(pier);
        });

        // 5. Left & Right 3-Story Wings with Yellow-Red-Blue Color-Blocked Corner Buttresses (matching Khu A.jpg)
        function createKhuAWingTexture(isLeft) {
          const wc = document.createElement('canvas');
          wc.width = 256;
          wc.height = 256;
          const wCtx = wc.getContext('2d');
          wCtx.fillStyle = '#f8fafc';
          wCtx.fillRect(0, 0, 256, 256);

          // Top Red roof cap + Sky-Blue fascia + Deep Royal-Blue spandrel bands
          wCtx.fillStyle = '#d92b2b';
          wCtx.fillRect(0, 0, 256, 16);
          wCtx.fillStyle = '#1d70b8';
          wCtx.fillRect(0, 16, 256, 22);
          wCtx.fillStyle = '#18458b';
          wCtx.fillRect(0, 38, 256, 16);
          wCtx.fillRect(0, 108, 256, 20);
          wCtx.fillRect(0, 178, 256, 20);

          // Color-Blocked Vertical Buttress Column (Yellow top, Red mid, Yellow bottom + Red side trim)
          const bx = isLeft ? 78 : 114;
          const rx = isLeft ? 132 : 84;
          // Yellow segments (top & bottom floors)
          wCtx.fillStyle = '#f5b82e';
          wCtx.fillRect(bx, 16, 54, 92);
          wCtx.fillRect(bx, 198, 54, 58);
          // Red segment (middle floor)
          wCtx.fillStyle = '#d92b2b';
          wCtx.fillRect(bx, 128, 54, 50);
          // Adjacent Red vertical side face of the buttress
          wCtx.fillStyle = '#d92b2b';
          wCtx.fillRect(rx, 16, 28, 240);
          // Re-draw Royal-Blue bands wrapping across the buttress
          wCtx.fillStyle = '#18458b';
          wCtx.fillRect(bx, 38, 82, 16);
          wCtx.fillRect(bx, 108, 82, 20);
          wCtx.fillRect(bx, 178, 82, 20);

          // 3 Floors of Sky-Blue Reflective Windows on both sides of the buttress
          const winCols = isLeft ? [[8, 62], [168, 78]] : [[10, 68], [176, 70]];
          [58, 132, 202].forEach(wy => {
            winCols.forEach(([wx, ww]) => {
              wCtx.fillStyle = '#7cc4e8';
              wCtx.fillRect(wx, wy, ww, 44);
              wCtx.strokeStyle = '#1e293b';
              wCtx.lineWidth = 3.5;
              wCtx.strokeRect(wx, wy, ww, 44);
              wCtx.beginPath();
              wCtx.moveTo(wx + ww / 2, wy); wCtx.lineTo(wx + ww / 2, wy + 44);
              wCtx.stroke();
            });
          });

          return new THREE.CanvasTexture(wc);
        }

        [-0.64, 0.64].forEach((wx, idx) => {
          const isLeft = (idx === 0);
          const wingMat = new THREE.MeshStandardMaterial({ map: createKhuAWingTexture(isLeft), roughness: 0.4 });
          const wing = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.94, 0.46),
            [aWhiteMat, aWhiteMat, aRedMat, aWhiteMat, wingMat, aWhiteMat]
          );
          wing.position.set(wx, 0.51, 0.06);
          wing.rotation.y = isLeft ? 0.28 : -0.28;
          wing.castShadow = true;
          bld.add(wing);

          // Peaked Red & Yellow Corner Buttress Cap at top of each wing (matching Khu A.jpg)
          const capPeak = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.26), aYellowMat);
          capPeak.position.set(wx * 0.92, 1.00, 0.14);
          capPeak.rotation.y = isLeft ? 0.28 : -0.28;
          const capTrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.28), aRedMat);
          capTrim.position.set(wx * 0.92, 1.07, 0.14);
          capTrim.rotation.y = isLeft ? 0.28 : -0.28;
          bld.add(capPeak, capTrim);
        });

        // 6. Foreground Details: Wooden Park Bench on Left, Potted Shrub on Right & 2 Tall Green Trees
        const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x92623a, roughness: 0.55 });
        const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.09), woodBenchMat);
        benchSeat.position.set(-0.44, 0.12, 0.43);
        const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.03), woodBenchMat);
        benchBack.position.set(-0.44, 0.17, 0.40);
        bld.add(benchSeat, benchBack);

        // Potted shrub on right
        const potMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
        potMesh.position.set(0.44, 0.11, 0.43);
        const shrubMesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), new THREE.MeshStandardMaterial({ color: 0x84cc16 }));
        shrubMesh.position.set(0.44, 0.20, 0.43);
        bld.add(potMesh, shrubMesh);

        // 2 Tall Lush Green Trees flanking the Portico
        const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.65 });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c8d32, roughness: 0.52 });
        [-0.46, 0.46].forEach(tx => {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.62, 10), barkMat);
          trunk.position.set(tx, 0.36, 0.32);
          const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 14), leafMat);
          c1.position.set(tx, 0.72, 0.30);
          const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), leafMat);
          c2.position.set(tx * 0.82, 0.64, 0.34);
          bld.add(trunk, c1, c2);
        });
      } else if (tile.id === 3) {
        // KHU B (Khu B.jpg): Exact color-accurate 3D model matching Khu B.jpg
        const bIvoryMat = new THREE.MeshStandardMaterial({ color: 0xf7f8ec, roughness: 0.42 });
        const bShadedIvoryMat = new THREE.MeshStandardMaterial({ color: 0xdfe2ce, roughness: 0.46 });
        const bRedMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.4 });
        const bYellowMat = new THREE.MeshStandardMaterial({ color: 0xf2b718, roughness: 0.4 });
        const bBlueMat = new THREE.MeshStandardMaterial({ color: 0x1c4596, roughness: 0.42 });
        const bStepMat = new THREE.MeshStandardMaterial({ color: 0xa85544, roughness: 0.5 });

        // 1. Curved Grey Grid-Paved Front Courtyard + 3 Terracotta Entrance Steps
        const courtCanvas = document.createElement('canvas');
        courtCanvas.width = 256;
        courtCanvas.height = 128;
        const ccCtx = courtCanvas.getContext('2d');
        ccCtx.fillStyle = '#9299a1';
        ccCtx.fillRect(0, 0, 256, 128);
        ccCtx.strokeStyle = '#272b30';
        ccCtx.lineWidth = 3;
        for (let x = 0; x <= 256; x += 42) {
          ccCtx.beginPath(); ccCtx.moveTo(128 + (x - 128) * 0.6, 0); ccCtx.lineTo(x, 128); ccCtx.stroke();
        }
        for (let y = 24; y <= 128; y += 34) {
          ccCtx.beginPath(); ccCtx.moveTo(0, y); ccCtx.lineTo(256, y); ccCtx.stroke();
        }
        const courtPlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(courtCanvas), roughness: 0.55 })
        );
        courtPlaza.position.y = 0.04;
        bld.add(courtPlaza);

        // Terracotta-red entrance steps podium + right-side wheelchair ramp with black handrail
        const stepPodium = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 0.44), bStepMat);
        stepPodium.position.set(0, 0.09, 0.16);
        bld.add(stepPodium);

        const rightRamp = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.22), bShadedIvoryMat);
        rightRamp.position.set(0.32, 0.13, 0.28);
        rightRamp.rotation.x = 0.22;
        const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.22), new THREE.MeshStandardMaterial({ color: 0x18181b }));
        rightRail.position.set(0.32, 0.19, 0.28);
        rightRail.rotation.x = 0.22;
        bld.add(rightRamp, rightRail);

        // 2. Center Recessed Lobby Wall (with open hallway, left small window, right large window & top red/blue bridge band)
        const centerWallCanvas = document.createElement('canvas');
        centerWallCanvas.width = 512;
        centerWallCanvas.height = 512;
        const cwCtx = centerWallCanvas.getContext('2d');
        cwCtx.fillStyle = '#e8ead8';
        cwCtx.fillRect(0, 0, 512, 512);
        // Top Red & Blue horizontal bands on the recessed center bridge
        cwCtx.fillStyle = '#d93829';
        cwCtx.fillRect(0, 52, 512, 18);
        cwCtx.fillStyle = '#1c4596';
        cwCtx.fillRect(0, 92, 512, 22);
        // Mid-level Blue horizontal band
        cwCtx.fillStyle = '#1c4596';
        cwCtx.fillRect(0, 268, 512, 26);

        // Ground-floor left small horizontal window (under blue band)
        cwCtx.fillStyle = '#87b0c2';
        cwCtx.fillRect(42, 322, 82, 42);
        cwCtx.strokeStyle = '#1e293b';
        cwCtx.lineWidth = 5;
        cwCtx.strokeRect(42, 322, 82, 42);

        // Ground-floor right large casement window
        cwCtx.fillStyle = '#87b0c2';
        cwCtx.fillRect(368, 315, 118, 96);
        cwCtx.strokeRect(368, 315, 118, 96);
        cwCtx.beginPath();
        cwCtx.moveTo(427, 315); cwCtx.lineTo(427, 411);
        cwCtx.moveTo(368, 348); cwCtx.lineTo(486, 348);
        cwCtx.stroke();

        // Center Open Entrance Hallway with perspective doors
        cwCtx.fillStyle = '#a3a89a';
        cwCtx.fillRect(166, 305, 180, 200);
        cwCtx.strokeRect(166, 305, 180, 200);
        cwCtx.fillStyle = '#c5cbb8';
        cwCtx.fillRect(198, 348, 116, 152);
        cwCtx.fillStyle = '#6c7268';
        cwCtx.fillRect(232, 398, 48, 86);
        cwCtx.strokeRect(232, 398, 48, 86);
        // Glass side panels inside entrance
        cwCtx.fillStyle = '#89a7b0';
        cwCtx.fillRect(172, 348, 28, 152);
        cwCtx.fillRect(312, 348, 28, 152);
        cwCtx.strokeRect(172, 348, 28, 152);
        cwCtx.strokeRect(312, 348, 28, 152);

        const centerWallMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(centerWallCanvas), roughness: 0.44 });
        const centerBlock = new THREE.Mesh(
          new THREE.BoxGeometry(0.66, 0.88, 0.44),
          [bShadedIvoryMat, bShadedIvoryMat, bRedMat, bShadedIvoryMat, centerWallMat, bShadedIvoryMat]
        );
        centerBlock.position.set(0, 0.48, -0.04);
        centerBlock.castShadow = true;
        bld.add(centerBlock);

        // 3. Left & Right Wings with Authentic Asymmetric Window Layout + Red Roof Cap + Double Royal-Blue Horizontal Bands
        function createKhuBWingTexture(isLeft) {
          const wc = document.createElement('canvas');
          wc.width = 512;
          wc.height = 512;
          const wCtx = wc.getContext('2d');
          wCtx.fillStyle = '#f7f8ec';
          wCtx.fillRect(0, 0, 512, 512);

          // Top Red roofline trim (y: 0..22)
          wCtx.fillStyle = '#d93829';
          wCtx.fillRect(0, 0, 512, 22);
          // Upper Royal-Blue horizontal band (y: 52..84)
          wCtx.fillStyle = '#1c4596';
          wCtx.fillRect(0, 52, 512, 32);
          // Middle Royal-Blue horizontal band (y: 282..314)
          wCtx.fillStyle = '#1c4596';
          wCtx.fillRect(0, 282, 512, 32);

          wCtx.strokeStyle = '#1e293b';
          wCtx.lineWidth = 4;
          wCtx.beginPath();
          wCtx.moveTo(0, 22); wCtx.lineTo(512, 22);
          wCtx.moveTo(0, 52); wCtx.lineTo(512, 52);
          wCtx.moveTo(0, 84); wCtx.lineTo(512, 84);
          wCtx.moveTo(0, 282); wCtx.lineTo(512, 282);
          wCtx.moveTo(0, 314); wCtx.lineTo(512, 314);
          wCtx.stroke();

          function drawCasementWindow(x, y, w, h, cols = 2) {
            // Projecting top lintel & bottom sill
            wCtx.fillStyle = '#ffffff';
            wCtx.fillRect(x - 6, y - 10, w + 12, 10);
            wCtx.strokeRect(x - 6, y - 10, w + 12, 10);
            wCtx.fillStyle = '#93c5fd';
            wCtx.fillRect(x, y, w, h);
            wCtx.strokeRect(x, y, w, h);
            wCtx.beginPath();
            wCtx.moveTo(x, y + h * 0.32); wCtx.lineTo(x + w, y + h * 0.32);
            for (let c = 1; c < cols; c++) {
              wCtx.moveTo(x + (w * c) / cols, y);
              wCtx.lineTo(x + (w * c) / cols, y + h);
            }
            wCtx.stroke();
          }

          if (isLeft) {
            // Left Wing (matching Khu B.jpg):
            // 1) Color-blocked vertical pilaster strip on the left side (Yellow top, Red mid, Yellow bottom)
            wCtx.fillStyle = '#f2b718';
            wCtx.fillRect(150, 22, 86, 260);
            wCtx.fillStyle = '#d93829';
            wCtx.fillRect(150, 170, 86, 112);
            wCtx.fillStyle = '#f2b718';
            wCtx.fillRect(150, 314, 86, 198);
            // Blue bands crossing the pilaster
            wCtx.fillStyle = '#1c4596';
            wCtx.fillRect(150, 52, 86, 32);
            wCtx.fillRect(150, 282, 86, 32);
            wCtx.strokeRect(150, 22, 86, 490);

            // Far-left outer bay windows + red vertical stripe
            wCtx.fillStyle = '#d93829';
            wCtx.fillRect(0, 180, 44, 102);
            wCtx.fillStyle = '#f2b718';
            wCtx.fillRect(0, 314, 44, 198);
            drawCasementWindow(52, 185, 88, 82, 2);
            drawCasementWindow(52, 345, 88, 95, 2);

            // Inner-left white wall with 2 small high horizontal clerestory windows (exact match to Khu B.jpg!)
            drawCasementWindow(268, 106, 92, 36, 2);
            drawCasementWindow(386, 102, 92, 36, 2);
          } else {
            // Right Wing (matching Khu B.jpg): Large casement windows across upper, middle & lower floors
            drawCasementWindow(42, 104, 210, 74, 4);
            drawCasementWindow(290, 122, 185, 74, 3);
            drawCasementWindow(275, 222, 195, 52, 3);
            drawCasementWindow(275, 342, 205, 92, 4);
          }

          return new THREE.CanvasTexture(wc);
        }

        [-0.48, 0.48].forEach((wx, idx) => {
          const isLeft = (idx === 0);
          const wingMat = new THREE.MeshStandardMaterial({ map: createKhuBWingTexture(isLeft), roughness: 0.42 });
          const wing = new THREE.Mesh(
            new THREE.BoxGeometry(0.68, 0.98, 0.48),
            [bShadedIvoryMat, bShadedIvoryMat, bRedMat, bShadedIvoryMat, wingMat, bShadedIvoryMat]
          );
          wing.position.set(wx, 0.53, 0.02);
          wing.rotation.y = isLeft ? 0.16 : -0.16;
          wing.castShadow = true;
          bld.add(wing);
        });

        // Tall Yellow & Red Stepped Accent Tower rising behind the Left Wing (matching top-left of Khu B.jpg)
        const leftColorTower = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.08, 0.36), bYellowMat);
        leftColorTower.position.set(-0.62, 0.58, -0.08);
        leftColorTower.rotation.y = 0.16;
        const leftTowerCap = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.38), bRedMat);
        leftTowerCap.position.set(-0.62, 1.14, -0.08);
        leftTowerCap.rotation.y = 0.16;
        bld.add(leftColorTower, leftTowerCap);

        // 4. Two-Tier Entrance Portico:
        // Tier A: Outer U-Shaped Ivory Portal Frame with Giant Red "B" on top center
        const outerPortalCanvas = document.createElement('canvas');
        outerPortalCanvas.width = 512;
        outerPortalCanvas.height = 112;
        const opCtx = outerPortalCanvas.getContext('2d');
        opCtx.fillStyle = '#f7f8ec';
        opCtx.fillRect(0, 0, 512, 112);
        opCtx.strokeStyle = '#272b30';
        opCtx.lineWidth = 6;
        opCtx.strokeRect(3, 3, 506, 106);

        const outerPortalBeam = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 0.16, 0.34),
          [bShadedIvoryMat, bShadedIvoryMat, bIvoryMat, bShadedIvoryMat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(outerPortalCanvas) }), bShadedIvoryMat]
        );
        outerPortalBeam.position.set(0, 0.72, 0.24);
        outerPortalBeam.castShadow = true;
        bld.add(outerPortalBeam);

        // Giant 3D Red "B" Emblem mounted on top-center of the Outer Portal Beam
        const bBadgeCanvas = document.createElement('canvas');
        bBadgeCanvas.width = 160;
        bBadgeCanvas.height = 160;
        const bbCtx = bBadgeCanvas.getContext('2d');
        bbCtx.fillStyle = '#f7f8ec';
        bbCtx.fillRect(0, 0, 160, 160);
        bbCtx.font = '900 128px Inter, sans-serif';
        bbCtx.textAlign = 'center';
        bbCtx.lineWidth = 14;
        bbCtx.strokeStyle = '#18181b';
        bbCtx.strokeText('B', 80, 126);
        bbCtx.fillStyle = '#d93829';
        bbCtx.fillText('B', 80, 126);
        const bLetterMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.22, 0.06),
          [bRedMat, bRedMat, bRedMat, bRedMat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(bBadgeCanvas) }), bRedMat]
        );
        bLetterMesh.position.set(0, 0.80, 0.39);
        bld.add(bLetterMesh);

        // Left & Right Thick Outer Ivory Portal Piers
        [-0.41, 0.41].forEach(px => {
          const outerPier = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.64, 0.34), bIvoryMat);
          outerPier.position.set(px, 0.36, 0.24);
          outerPier.castShadow = true;
          bld.add(outerPier);
        });

        // Tier B: Inner Overhanging "LECTURE" Canopy + Ribbed Grey Ceiling + 1 Yellow Column & 1 Blue Column
        const lectureCanvas = document.createElement('canvas');
        lectureCanvas.width = 512;
        lectureCanvas.height = 96;
        const lcCtx = lectureCanvas.getContext('2d');
        lcCtx.fillStyle = '#f7f8ec';
        lcCtx.fillRect(0, 0, 512, 96);
        lcCtx.strokeStyle = '#272b30';
        lcCtx.lineWidth = 6;
        lcCtx.strokeRect(3, 3, 506, 90);
        lcCtx.fillStyle = '#18181b';
        lcCtx.font = '900 44px Inter, sans-serif';
        lcCtx.textAlign = 'center';
        lcCtx.fillText('LECTURE', 256, 64);

        const soffitCanvas = document.createElement('canvas');
        soffitCanvas.width = 256;
        soffitCanvas.height = 128;
        const sfCtx = soffitCanvas.getContext('2d');
        sfCtx.fillStyle = '#b4b9ae';
        sfCtx.fillRect(0, 0, 256, 128);
        sfCtx.strokeStyle = '#272b30';
        sfCtx.lineWidth = 3;
        for (let x = 16; x < 256; x += 24) {
          sfCtx.beginPath(); sfCtx.moveTo(x, 0); sfCtx.lineTo(x, 128); sfCtx.stroke();
        }

        const innerCanopy = new THREE.Mesh(
          new THREE.BoxGeometry(0.70, 0.11, 0.36),
          [bShadedIvoryMat, bShadedIvoryMat, bIvoryMat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(soffitCanvas) }), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(lectureCanvas) }), bShadedIvoryMat]
        );
        innerCanopy.position.set(0, 0.56, 0.28);
        innerCanopy.castShadow = true;
        bld.add(innerCanopy);

        // Signature Left Golden-Yellow Column & Right Royal-Blue Column
        const colYellow = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.44, 20), bYellowMat);
        colYellow.position.set(-0.20, 0.30, 0.34);
        colYellow.castShadow = true;
        const colBlue = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.44, 20), bBlueMat);
        colBlue.position.set(0.20, 0.30, 0.34);
        colBlue.castShadow = true;
        bld.add(colYellow, colBlue);

        // 5. Lush Green Trees framing Left & Right Foreground Edges (matching Khu B.jpg)
        const treeBarkMat = new THREE.MeshStandardMaterial({ color: 0x5c4d42, roughness: 0.7 });
        const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x6ca13b, roughness: 0.55 });
        [-0.74, 0.74].forEach(tx => {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.56, 10), treeBarkMat);
          trunk.position.set(tx, 0.32, 0.32);
          const crown1 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), treeLeafMat);
          crown1.position.set(tx, 0.64, 0.32);
          const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), treeLeafMat);
          crown2.position.set(tx * 0.88, 0.54, 0.36);
          bld.add(trunk, crown1, crown2);
        });
      } else if (tile.id === 8) {
        // TRUNG TÂM SINH VIÊN (Trung tâm sinh viên.jpg): Chuẩn bảng màu & kiến trúc từ ảnh gốc
        const scWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f9fc, roughness: 0.34 });
        const scShadeBlueGreyMat = new THREE.MeshStandardMaterial({ color: 0xb8c8d6, roughness: 0.42 });
        const scSoffitGreyMat = new THREE.MeshStandardMaterial({ color: 0x7b8c99, roughness: 0.46 });
        const scDarkNeckMat = new THREE.MeshStandardMaterial({ color: 0x52616d, roughness: 0.5 });
        const scStepBrownMat = new THREE.MeshStandardMaterial({ color: 0x8c583a, roughness: 0.48 });
        const scBlackOutlineMat = new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.5 });

        // 1. Sân lát đá xám xanh (#a7b6c2) có vòng cung viền đen & họa tiết đá lát rẻ quạt đồng tâm (Cobblestone fan pattern)
        const courtCanvas = document.createElement('canvas');
        courtCanvas.width = 512;
        courtCanvas.height = 256;
        const ccCtx = courtCanvas.getContext('2d');
        ccCtx.fillStyle = '#a7b6c2';
        ccCtx.fillRect(0, 0, 512, 256);

        // Họa tiết vân gạch đồng tâm rẻ quạt bên trong các ô đá
        ccCtx.strokeStyle = '#6c7d8c';
        ccCtx.lineWidth = 2.5;
        const fanCenters = [[128, 220], [256, 230], [384, 220], [192, 110], [320, 110]];
        fanCenters.forEach(([fx, fy]) => {
          for (let r = 18; r <= 78; r += 15) {
            ccCtx.beginPath();
            ccCtx.arc(fx, fy, r, Math.PI * 1.1, Math.PI * 1.9);
            ccCtx.stroke();
          }
        });

        // Lưới mạch gạch hội tụ theo phối cảnh từ chân bậc tam cấp ra tiền cảnh
        ccCtx.strokeStyle = '#1e293b';
        ccCtx.lineWidth = 3.5;
        [24, 64, 118, 184].forEach(y => {
          ccCtx.beginPath();
          ccCtx.moveTo(0, y);
          ccCtx.lineTo(512, y);
          ccCtx.stroke();
        });
        for (let i = -1; i <= 7; i++) {
          const topX = 76 + (i / 6) * 360;
          const botX = -90 + (i / 6) * 692;
          ccCtx.beginPath();
          ccCtx.moveTo(topX, 0);
          ccCtx.lineTo(botX, 256);
          ccCtx.stroke();
        }

        // Đường viền vòng cung lớn ôm quanh sân trước (đúng chi tiết nổi bật ở tiền cảnh ảnh gốc)
        ccCtx.strokeStyle = '#11161c';
        ccCtx.lineWidth = 5;
        ccCtx.beginPath();
        ccCtx.ellipse(256, 132, 232, 98, 0, 0.08 * Math.PI, 0.92 * Math.PI);
        ccCtx.stroke();

        const courtPlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(courtCanvas), roughness: 0.46 })
        );
        courtPlaza.position.y = 0.04;
        courtPlaza.receiveShadow = true;
        bld.add(courtPlaza);

        // 2. Bậc tam cấp 3 tầng màu nâu đất (#8c583a) chạy rộng ngang mặt tiền
        for (let st = 0; st < 3; st++) {
          const stepW = 1.32 - st * 0.05;
          const stepD = 0.36 - st * 0.03;
          const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.022, stepD), scStepBrownMat);
          stepMesh.position.set(0, 0.09 + st * 0.022, 0.16 - st * 0.015);
          bld.add(stepMesh);
        }

        // 3. Khối Thân Chính Màu Trắng Sáng (#f4f9fc) với Texture Mặt Tiền Chuẩn Xác Từng Chi Tiết
        const facadeCanvas = document.createElement('canvas');
        facadeCanvas.width = 1024;
        facadeCanvas.height = 768;
        const fCtx = facadeCanvas.getContext('2d');

        // Nền tường trắng sáng
        fCtx.fillStyle = '#f4f9fc';
        fCtx.fillRect(0, 0, 1024, 768);

        // Dải bóng đổ xám xanh nhạt (#b2c4d4) ngay sát mép trên mặt tiền dưới cổ mái
        fCtx.fillStyle = '#b2c4d4';
        fCtx.fillRect(0, 0, 1024, 42);

        // --- Ba Hàng Cửa Sổ Băng Ngang Phía Trên (y: 86, 148, 210) ---
        // Bố cục chuẩn ảnh gốc: [Cụm trái 2 ô ngắn] — [3 Băng dài ở giữa, mỗi băng 4 ô] — [Cụm phải 2 ô ngắn]
        const winRowsY = [86, 148, 210];
        const winH = 26;
        const winBands = [
          { x: 96,  w: 64,  cells: 2 },
          { x: 196, w: 184, cells: 4 },
          { x: 416, w: 192, cells: 4 },
          { x: 644, w: 184, cells: 4 },
          { x: 864, w: 64,  cells: 2 }
        ];

        winRowsY.forEach(wy => {
          winBands.forEach(band => {
            // Bóng gờ lanh-tô phía trên mỗi băng cửa sổ
            fCtx.fillStyle = '#94a7b5';
            fCtx.fillRect(band.x - 2, wy - 5, band.w + 4, 5);
            // Màu kính xám xanh đậm (#4f6d7a)
            fCtx.fillStyle = '#4f6d7a';
            fCtx.fillRect(band.x, wy, band.w, winH);
            // Viền khung đen & đố dọc chia ô
            fCtx.strokeStyle = '#11161c';
            fCtx.lineWidth = 3.5;
            fCtx.strokeRect(band.x, wy, band.w, winH);
            const cellW = band.w / band.cells;
            for (let c = 1; c < band.cells; c++) {
              fCtx.beginPath();
              fCtx.moveTo(band.x + c * cellW, wy);
              fCtx.lineTo(band.x + c * cellW, wy + winH);
              fCtx.stroke();
            }
          });
        });

        // --- Vách Kính Lớn Tầng 1 (Curtain Wall y: 380 -> 760, x: 112 -> 912) ---
        const cwX = 112, cwY = 380, cwW = 800, cwH = 380;

        // Hốc tường thụt vào hai bên vách kính màu xám xanh (#8fa3b0)
        fCtx.fillStyle = '#8fa3b0';
        fCtx.fillRect(cwX - 24, cwY, 24, cwH);
        fCtx.fillRect(cwX + cwW, cwY, 24, cwH);

        // Nền bầu trời kính xanh da trời sáng (#7bc4e8)
        fCtx.fillStyle = '#7bc4e8';
        fCtx.fillRect(cwX, cwY, cwW, cwH);

        // Bóng phản chiếu các tòa nhà cao tầng màu xanh xám đậm (#3b6982) ở nửa dưới vách kính (đúng chi tiết trong ảnh)
        fCtx.fillStyle = '#3b6982';
        const skylineBlocks = [
          [112, 620, 48, 140], [160, 565, 55, 195], [215, 645, 38, 115], [253, 590, 62, 170],
          [315, 630, 50, 130], [365, 540, 58, 220], [595, 610, 54, 150], [649, 555, 64, 205],
          [713, 640, 45, 120], [758, 575, 58, 185], [816, 615, 96, 145]
        ];
        skylineBlocks.forEach(([sx, sy, sw, sh]) => {
          fCtx.fillRect(sx, sy, sw, sh);
        });

        // Các dải vệt phản quang trắng chéo sắc nét trên mặt kính
        fCtx.save();
        fCtx.beginPath();
        fCtx.rect(cwX, cwY, cwW, cwH);
        fCtx.clip();
        fCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        [
          [140, 740, 310, 390, 38],
          [210, 740, 380, 390, 22],
          [420, 660, 560, 390, 34],
          [580, 740, 755, 390, 40],
          [660, 740, 835, 390, 20]
        ].forEach(([x1, y1, x2, y2, w]) => {
          fCtx.beginPath();
          fCtx.moveTo(x1, y1);
          fCtx.lineTo(x2, y2);
          fCtx.lineTo(x2 + w, y2);
          fCtx.lineTo(x1 + w, y1);
          fCtx.closePath();
          fCtx.fill();
        });
        fCtx.restore();

        // Lưới khung nhôm đen chia vách kính thành 10 cột x 4 hàng
        fCtx.strokeStyle = '#11161c';
        fCtx.lineWidth = 4;
        fCtx.strokeRect(cwX, cwY, cwW, cwH);
        const glassCols = 10;
        const colW = cwW / glassCols;
        for (let c = 1; c < glassCols; c++) {
          fCtx.beginPath();
          fCtx.moveTo(cwX + c * colW, cwY);
          fCtx.lineTo(cwX + c * colW, cwY + cwH);
          fCtx.stroke();
        }
        [475, 570, 665].forEach(gy => {
          fCtx.beginPath();
          fCtx.moveTo(cwX, gy);
          fCtx.lineTo(cwX + cwW, gy);
          fCtx.stroke();
        });

        // Cửa chính ra vào ở 2 ô trung tâm phía dưới (màu xám xanh đậm #394f59)
        const doorX = cwX + 4 * colW;
        const doorW = 2 * colW;
        fCtx.fillStyle = '#394f59';
        fCtx.fillRect(doorX, 570, doorW, 190);
        fCtx.strokeStyle = '#11161c';
        fCtx.lineWidth = 4.5;
        fCtx.strokeRect(doorX, 570, doorW, 190);
        fCtx.fillStyle = '#293a42';
        fCtx.fillRect(doorX + 34, 608, doorW - 68, 152);
        fCtx.strokeRect(doorX + 34, 608, doorW - 68, 152);

        // Bảng hiệu trắng chữ "VKU" 3 màu (Đỏ - Vàng - Xanh) + Đường cong vàng ngay phía trên cửa chính
        const signX = doorX + 12, signY = 482, signW = doorW - 24, signH = 80;
        fCtx.fillStyle = '#ffffff';
        fCtx.fillRect(signX, signY, signW, signH);
        fCtx.strokeStyle = '#1e293b';
        fCtx.lineWidth = 3;
        fCtx.strokeRect(signX, signY, signW, signH);

        fCtx.font = '900 44px Inter, sans-serif';
        fCtx.textAlign = 'center';
        fCtx.fillStyle = '#d62828';
        fCtx.fillText('V', 474, signY + 46);
        fCtx.fillStyle = '#f7b801';
        fCtx.fillText('K', 512, signY + 46);
        fCtx.fillStyle = '#1d4ed8';
        fCtx.fillText('U', 550, signY + 46);

        // Cánh cung vàng dưới chữ VKU
        fCtx.strokeStyle = '#f7b801';
        fCtx.lineWidth = 5;
        fCtx.beginPath();
        fCtx.moveTo(462, signY + 58);
        fCtx.quadraticCurveTo(512, signY + 48, 562, signY + 58);
        fCtx.stroke();

        // Viền khung đen quanh mặt tiền khối nhà
        fCtx.strokeStyle = '#11161c';
        fCtx.lineWidth = 6;
        fCtx.strokeRect(3, 3, 1018, 762);

        const facadeTex = new THREE.CanvasTexture(facadeCanvas);
        facadeTex.anisotropy = 4;
        const facadeFrontMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.36 });

        // Texture mặt hông bên phải có dải cửa kính xanh chạy dọc cạnh tường (khớp chi tiết mép phải trong ảnh)
        const rightSideCanvas = document.createElement('canvas');
        rightSideCanvas.width = 256;
        rightSideCanvas.height = 512;
        const rsCtx = rightSideCanvas.getContext('2d');
        rsCtx.fillStyle = '#dce6f0';
        rsCtx.fillRect(0, 0, 256, 512);
        rsCtx.fillStyle = '#589ec2';
        rsCtx.fillRect(18, 24, 96, 468);
        rsCtx.strokeStyle = '#11161c';
        rsCtx.lineWidth = 4;
        rsCtx.strokeRect(18, 24, 96, 468);
        for (let y = 72; y < 480; y += 52) {
          rsCtx.beginPath();
          rsCtx.moveTo(18, y);
          rsCtx.lineTo(114, y);
          rsCtx.stroke();
        }
        const rightSideMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(rightSideCanvas), roughness: 0.4 });

        const mainBody = new THREE.Mesh(
          new THREE.BoxGeometry(1.24, 0.78, 0.56),
          [rightSideMat, scWhiteMat, scWhiteMat, scWhiteMat, facadeFrontMat, scWhiteMat]
        );
        mainBody.position.set(0, 0.52, -0.04);
        mainBody.castShadow = true;
        bld.add(mainBody);

        // 4. Bốn Trụ Cột Tròn Trắng Đỡ Mái Đón Sảnh (Có đổ bóng xám xanh hai bên thân cột)
        [-0.41, -0.145, 0.145, 0.41].forEach(cx => {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.39, 20), scWhiteMat);
          pillar.position.set(cx, 0.325, 0.28);
          pillar.castShadow = true;
          bld.add(pillar);
        });

        // 5. Mái Đón Sảnh Vươn Rộng (Canopy): Viền trắng xám, gầm xám đậm, chính giữa có 3 dải màu Đỏ — Vàng — Xanh Navy cách nhau bởi 2 khoảng xám và gập xuống mặt gầm
        const canopyFrontCanvas = document.createElement('canvas');
        canopyFrontCanvas.width = 512;
        canopyFrontCanvas.height = 64;
        const cfCtx = canopyFrontCanvas.getContext('2d');
        cfCtx.fillStyle = '#c5d1db';
        cfCtx.fillRect(0, 0, 512, 64);

        // 3 dải màu (Đỏ #d62828, Vàng #f7b801, Xanh Navy #142459) có khoảng cách xám ở giữa đúng theo ảnh gốc
        const stripeSpecs = [
          { x: 138, w: 68, color: '#d62828' },
          { x: 222, w: 68, color: '#f7b801' },
          { x: 306, w: 68, color: '#142459' }
        ];
        stripeSpecs.forEach(s => {
          cfCtx.fillStyle = s.color;
          cfCtx.fillRect(s.x, 0, s.w, 64);
          cfCtx.strokeStyle = '#11161c';
          cfCtx.lineWidth = 3;
          cfCtx.strokeRect(s.x, 0, s.w, 64);
        });
        cfCtx.strokeStyle = '#11161c';
        cfCtx.lineWidth = 5;
        cfCtx.strokeRect(2, 2, 508, 60);

        // Mặt dưới gầm mái đón (Soffit) màu xám đậm (#6d7d88) có 3 dải màu tiếp nối chạy sâu vào trong vách kính
        const canopyBottomCanvas = document.createElement('canvas');
        canopyBottomCanvas.width = 512;
        canopyBottomCanvas.height = 128;
        const cbCtx = canopyBottomCanvas.getContext('2d');
        cbCtx.fillStyle = '#6d7d88';
        cbCtx.fillRect(0, 0, 512, 128);
        const botStripes = [
          { x: 138, w: 68, color: '#a31d1d' },
          { x: 222, w: 68, color: '#d49b00' },
          { x: 306, w: 68, color: '#0d183d' }
        ];
        botStripes.forEach(s => {
          cbCtx.fillStyle = s.color;
          cbCtx.fillRect(s.x, 0, s.w, 128);
          cbCtx.strokeStyle = '#11161c';
          cbCtx.lineWidth = 3;
          cbCtx.strokeRect(s.x, 0, s.w, 128);
        });
        cbCtx.strokeStyle = '#11161c';
        cbCtx.lineWidth = 5;
        cbCtx.strokeRect(2, 2, 508, 124);

        const canopyFrontMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canopyFrontCanvas), roughness: 0.36 });
        const canopyBottomMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canopyBottomCanvas), roughness: 0.45 });

        const canopyBox = new THREE.Mesh(
          new THREE.BoxGeometry(1.06, 0.055, 0.24),
          [scShadeBlueGreyMat, scShadeBlueGreyMat, scWhiteMat, canopyBottomMat, canopyFrontMat, scShadeBlueGreyMat]
        );
        canopyBox.position.set(0, 0.535, 0.31);
        canopyBox.castShadow = true;
        bld.add(canopyBox);

        // 6. Phần Cổ Mái Thụt Vào (Màu xám đậm #52616d + 7 trụ đỡ ngắn màu xám sáng như trong ảnh)
        const roofNeck = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.075, 0.48), scDarkNeckMat);
        roofNeck.position.set(0, 0.94, -0.04);
        bld.add(roofNeck);

        [-0.54, -0.36, -0.14, 0.08, 0.28, 0.42, 0.54].forEach(sx => {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.065, 0.05), scShadeBlueGreyMat);
          strut.position.set(sx, 0.94, 0.20);
          bld.add(strut);
        });

        // 7. Mái Bằng Lớn Vươn Rộng (Overhanging Flat Roof): Gầm mái màu xám xanh (#7b8c99), diềm mái trước màu trắng sáng hơi uốn vòm nhẹ
        const mainRoofSlab = new THREE.Mesh(
          new THREE.BoxGeometry(1.48, 0.052, 0.78),
          [scShadeBlueGreyMat, scShadeBlueGreyMat, scWhiteMat, scSoffitGreyMat, scWhiteMat, scShadeBlueGreyMat]
        );
        mainRoofSlab.position.set(0, 0.995, -0.02);
        mainRoofSlab.castShadow = true;

        // Lớp diềm đỉnh mái hơi vồng nhẹ ở trung tâm tạo độ cong mềm đúng phối cảnh góc rộng của ảnh gốc
        const roofCrownArc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.74, 0.74, 0.78, 32, 1, false, -0.18, 0.36),
          scWhiteMat
        );
        roofCrownArc.rotation.x = Math.PI / 2;
        roofCrownArc.scale.set(1.02, 1, 0.22);
        roofCrownArc.position.set(0, 0.97, -0.02);

        // Viền đen mảnh chạy quanh mép mái trên cùng
        const roofEdgeLine = new THREE.Mesh(new THREE.BoxGeometry(1.486, 0.009, 0.786), scBlackOutlineMat);
        roofEdgeLine.position.set(0, 0.968, -0.02);

        bld.add(mainRoofSlab, roofCrownArc, roofEdgeLine);
      } else if (tile.id === 9) {
        // KHU C (Khu C.jpg): Exact color-accurate 3D model matching Khu C.jpg
        const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf5f7e6, roughness: 0.42 });
        const shadedIvoryMat = new THREE.MeshStandardMaterial({ color: 0xdce1c8, roughness: 0.46 });
        const darkSoffitMat = new THREE.MeshStandardMaterial({ color: 0x737a6c, roughness: 0.55 });
        const terracottaStepMat = new THREE.MeshStandardMaterial({ color: 0xa66352, roughness: 0.5 });

        // 1. Curved Grey Grid-Paved Front Courtyard + Terracotta Entrance Podium
        const courtCanvas = document.createElement('canvas');
        courtCanvas.width = 256;
        courtCanvas.height = 128;
        const ccCtx = courtCanvas.getContext('2d');
        ccCtx.fillStyle = '#8b929a';
        ccCtx.fillRect(0, 0, 256, 128);
        ccCtx.strokeStyle = '#272b30';
        ccCtx.lineWidth = 3;
        for (let x = 0; x <= 256; x += 32) {
          ccCtx.beginPath(); ccCtx.moveTo(128 + (x - 128) * 0.65, 0); ccCtx.lineTo(x, 128); ccCtx.stroke();
        }
        for (let y = 18; y <= 128; y += 26) {
          ccCtx.beginPath(); ccCtx.moveTo(0, y); ccCtx.lineTo(256, y); ccCtx.stroke();
        }
        const courtPlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(courtCanvas), roughness: 0.55 })
        );
        courtPlaza.position.y = 0.04;
        bld.add(courtPlaza);

        // Terracotta-brown entrance podium under lobby & columns
        const entranceStep = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.48), terracottaStepMat);
        entranceStep.position.set(0, 0.09, 0.12);
        bld.add(entranceStep);

        // 2. Center 2-Story Recessed Lobby Block (with 3 upper clerestory windows + ground glass walls & open corridor)
        const centerCanvas = document.createElement('canvas');
        centerCanvas.width = 512;
        centerCanvas.height = 512;
        const cfCtx = centerCanvas.getContext('2d');
        cfCtx.fillStyle = '#f5f7e6';
        cfCtx.fillRect(0, 0, 512, 512);
        // Top double cornice lines
        cfCtx.strokeStyle = '#272b30';
        cfCtx.lineWidth = 5;
        cfCtx.strokeRect(4, 6, 504, 24);

        // 3 Upper Clerestory Window Bays (above the canopy)
        [[28, 52, 132, 82], [176, 52, 160, 82], [352, 52, 132, 82]].forEach(([wx, wy, ww, wh]) => {
          cfCtx.fillStyle = '#8fa8a8';
          cfCtx.fillRect(wx, wy, ww, wh);
          cfCtx.strokeStyle = '#272b30';
          cfCtx.lineWidth = 5;
          cfCtx.strokeRect(wx, wy, ww, wh);
          // Window mullions
          cfCtx.beginPath();
          cfCtx.moveTo(wx + ww / 2, wy); cfCtx.lineTo(wx + ww / 2, wy + wh);
          cfCtx.moveTo(wx, wy + wh * 0.45); cfCtx.lineTo(wx + ww, wy + wh * 0.45);
          cfCtx.stroke();
        });

        // Ground-floor Left & Right 3x3 Teal-Grey Glass Window Panels
        [[24, 260, 128, 240], [360, 260, 128, 240]].forEach(([gx, gy, gw, gh]) => {
          cfCtx.fillStyle = '#82a0a2';
          cfCtx.fillRect(gx, gy, gw, gh);
          cfCtx.strokeStyle = '#272b30';
          cfCtx.lineWidth = 5;
          cfCtx.strokeRect(gx, gy, gw, gh);
          cfCtx.beginPath();
          cfCtx.moveTo(gx + gw / 2, gy); cfCtx.lineTo(gx + gw / 2, gy + gh);
          cfCtx.moveTo(gx, gy + gh * 0.33); cfCtx.lineTo(gx + gw, gy + gh * 0.33);
          cfCtx.moveTo(gx, gy + gh * 0.66); cfCtx.lineTo(gx + gw, gy + gh * 0.66);
          cfCtx.stroke();
        });

        // Center Open Entrance Hallway & Teal-Blue Framed Glass Double Doors
        cfCtx.fillStyle = '#d8dec2';
        cfCtx.fillRect(172, 260, 168, 244);
        cfCtx.strokeStyle = '#272b30';
        cfCtx.lineWidth = 5;
        cfCtx.strokeRect(172, 260, 168, 244);
        // Transom window above doorway
        cfCtx.fillStyle = '#9db4b4';
        cfCtx.fillRect(178, 266, 156, 48);
        cfCtx.strokeRect(178, 266, 156, 48);
        // Inner hallway perspective & far dark doorway
        cfCtx.fillStyle = '#73786e';
        cfCtx.fillRect(226, 378, 60, 92);
        cfCtx.strokeRect(226, 378, 60, 92);
        // Left & Right open glass door leaves with blue frames
        cfCtx.fillStyle = '#6da0b5';
        cfCtx.fillRect(178, 320, 38, 180);
        cfCtx.fillRect(296, 320, 38, 180);
        cfCtx.strokeStyle = '#1e3a5f';
        cfCtx.lineWidth = 5;
        cfCtx.strokeRect(178, 320, 38, 180);
        cfCtx.strokeRect(296, 320, 38, 180);

        const centerFrontMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(centerCanvas), roughness: 0.42 });
        const centerBlock = new THREE.Mesh(
          new THREE.BoxGeometry(0.78, 0.90, 0.46),
          [shadedIvoryMat, shadedIvoryMat, ivoryMat, shadedIvoryMat, centerFrontMat, shadedIvoryMat]
        );
        centerBlock.position.set(0, 0.51, -0.06);
        centerBlock.castShadow = true;
        bld.add(centerBlock);

        // 3. Left & Right Tall Wing Towers with Open Top Pergola Cutout Frame & Vertical/Horizontal Windows
        function createWingTowerCanvas(isLeft) {
          const wc = document.createElement('canvas');
          wc.width = 256;
          wc.height = 512;
          const wCtx = wc.getContext('2d');
          wCtx.fillStyle = '#f5f7e6';
          wCtx.fillRect(0, 0, 256, 512);

          // Horizontal story seam lines
          wCtx.strokeStyle = '#272b30';
          wCtx.lineWidth = 4;
          [72, 265].forEach(sy => {
            wCtx.beginPath(); wCtx.moveTo(0, sy); wCtx.lineTo(256, sy); wCtx.stroke();
          });

          // Tall Vertical Window Strip along the inner edge of each tower
          const vx = isLeft ? 190 : 18;
          [[92, 160], [280, 175]].forEach(([vy, vh]) => {
            wCtx.fillStyle = '#7e9b9b';
            wCtx.fillRect(vx, vy, 48, vh);
            wCtx.strokeStyle = '#272b30';
            wCtx.lineWidth = 5;
            wCtx.strokeRect(vx, vy, 48, vh);
            wCtx.beginPath();
            wCtx.moveTo(vx, vy + vh * 0.35); wCtx.lineTo(vx + 48, vy + vh * 0.35);
            wCtx.moveTo(vx, vy + vh * 0.70); wCtx.lineTo(vx + 48, vy + vh * 0.70);
            wCtx.stroke();
          });

          // Small Horizontal Rectangular Casement Windows on the main tower wall
          const hx = isLeft ? 54 : 114;
          const hyList = isLeft ? [155, 315] : [165];
          hyList.forEach(hy => {
            wCtx.fillStyle = '#7e9b9b';
            wCtx.fillRect(hx, hy, 84, 34);
            wCtx.strokeStyle = '#272b30';
            wCtx.lineWidth = 5;
            wCtx.strokeRect(hx, hy, 84, 34);
          });

          return new THREE.CanvasTexture(wc);
        }

        [-0.55, 0.55].forEach((tx, idx) => {
          const isLeft = (idx === 0);
          const towerGroup = new THREE.Group();
          towerGroup.position.set(tx, 0.08, 0.06);
          towerGroup.rotation.y = isLeft ? 0.16 : -0.16;

          const towerFrontMat = new THREE.MeshStandardMaterial({ map: createWingTowerCanvas(isLeft), roughness: 0.42 });
          // Main tower body (up to y = 0.90)
          const mainTower = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.90, 0.54),
            [shadedIvoryMat, shadedIvoryMat, ivoryMat, shadedIvoryMat, towerFrontMat, shadedIvoryMat]
          );
          mainTower.position.y = 0.45;
          mainTower.castShadow = true;
          towerGroup.add(mainTower);

          // Open Rooftop Pergola Frame on top of each tower (y = 0.90 .. 1.12, matching Khu C.jpg)
          const pierL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.54), ivoryMat);
          pierL.position.set(-0.175, 1.01, 0);
          const pierR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.54), ivoryMat);
          pierR.position.set(0.175, 1.01, 0);
          const topBeam = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.07, 0.54),
            [shadedIvoryMat, shadedIvoryMat, ivoryMat, darkSoffitMat, ivoryMat, shadedIvoryMat]
          );
          topBeam.position.set(0, 1.12, 0);
          towerGroup.add(pierL, pierR, topBeam);

          bld.add(towerGroup);
        });

        // 4. Wide Overhanging Canopy ("C LECTURE" on clean ivory fascia + ribbed grey underside soffit)
        const canopyFrontCanvas = document.createElement('canvas');
        canopyFrontCanvas.width = 512;
        canopyFrontCanvas.height = 128;
        const cf2Ctx = canopyFrontCanvas.getContext('2d');
        cf2Ctx.fillStyle = '#f8f9ec';
        cf2Ctx.fillRect(0, 0, 512, 128);
        cf2Ctx.strokeStyle = '#272b30';
        cf2Ctx.lineWidth = 6;
        cf2Ctx.strokeRect(3, 3, 506, 122);
        // Bold Red "C" with crisp black outline
        cf2Ctx.font = '900 72px Inter, sans-serif';
        cf2Ctx.textAlign = 'center';
        cf2Ctx.lineWidth = 10;
        cf2Ctx.strokeStyle = '#18181b';
        cf2Ctx.strokeText('C', 256, 74);
        cf2Ctx.fillStyle = '#e03e2d';
        cf2Ctx.fillText('C', 256, 74);
        // Black "LECTURE" text underneath
        cf2Ctx.fillStyle = '#18181b';
        cf2Ctx.font = '900 28px Inter, sans-serif';
        cf2Ctx.fillText('LECTURE', 256, 110);

        const canopyBottomCanvas = document.createElement('canvas');
        canopyBottomCanvas.width = 256;
        canopyBottomCanvas.height = 128;
        const cbCtx = canopyBottomCanvas.getContext('2d');
        cbCtx.fillStyle = '#b8bdb2';
        cbCtx.fillRect(0, 0, 256, 128);
        cbCtx.strokeStyle = '#272b30';
        cbCtx.lineWidth = 3;
        for (let x = 16; x < 256; x += 24) {
          cbCtx.beginPath(); cbCtx.moveTo(x, 0); cbCtx.lineTo(x, 128); cbCtx.stroke();
        }

        const canopyFrontMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canopyFrontCanvas), roughness: 0.38 });
        const canopyBottomMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canopyBottomCanvas), roughness: 0.5 });

        const canopyC = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 0.20, 0.42),
          [shadedIvoryMat, shadedIvoryMat, ivoryMat, canopyBottomMat, canopyFrontMat, shadedIvoryMat]
        );
        canopyC.position.set(0, 0.62, 0.24);
        canopyC.castShadow = true;
        bld.add(canopyC);

        // 2 Tall Cylindrical Ivory-White Columns supporting the canopy
        [-0.24, 0.24].forEach(px => {
          const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.50, 20), ivoryMat);
          pil.position.set(px, 0.32, 0.32);
          pil.castShadow = true;
          bld.add(pil);
        });

        // Side Wheelchair Ramps with Black Handrails flanking the entrance
        [-0.36, 0.36].forEach(rx => {
          const rampWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.24), shadedIvoryMat);
          rampWall.position.set(rx, 0.14, 0.26);
          rampWall.rotation.x = 0.22;
          const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.24), new THREE.MeshStandardMaterial({ color: 0x18181b }));
          railBar.position.set(rx, 0.21, 0.26);
          railBar.rotation.x = 0.22;
          bld.add(rampWall, railBar);
        });

        // 5. Iconic "Map of the Campus" Signboard at the Front-Left Base (matching Khu C.jpg)
        const mapCanvas = document.createElement('canvas');
        mapCanvas.width = 160;
        mapCanvas.height = 160;
        const mCtx = mapCanvas.getContext('2d');
        mCtx.fillStyle = '#f5f7e6';
        mCtx.fillRect(0, 0, 160, 160);
        mCtx.strokeStyle = '#272b30';
        mCtx.lineWidth = 6;
        mCtx.strokeRect(3, 3, 154, 154);
        mCtx.fillStyle = '#18181b';
        mCtx.font = '900 15px Inter, sans-serif';
        mCtx.textAlign = 'center';
        mCtx.fillText('Map of the Campus', 80, 26);
        // Green campus blocks & orange legend icon
        mCtx.fillStyle = '#5da344';
        mCtx.fillRect(48, 42, 36, 56);
        mCtx.fillRect(92, 48, 48, 46);
        mCtx.fillStyle = '#eab308';
        mCtx.fillRect(16, 82, 24, 30);
        mCtx.fillStyle = '#94a3b8';
        mCtx.fillRect(6, 126, 148, 28);

        const mapSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.26, 0.05),
          [shadedIvoryMat, shadedIvoryMat, shadedIvoryMat, shadedIvoryMat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(mapCanvas) }), shadedIvoryMat]
        );
        mapSign.position.set(-0.60, 0.21, 0.36);
        mapSign.rotation.y = 0.22;
        mapSign.rotation.x = -0.18;
        bld.add(mapSign);

        // 6. Foreground Green Bushes with Yellow Flowers at Left & Right Corners
        const bushGreenMat = new THREE.MeshStandardMaterial({ color: 0x6b9e3e, roughness: 0.55 });
        [[-0.66, 0.42], [0.66, 0.42]].forEach(([bx, bz]) => {
          const bush = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), bushGreenMat);
          bush.scale.set(1.3, 0.75, 0.9);
          bush.position.set(bx, 0.12, bz);
          const flower = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), yellowMat);
          flower.position.set(bx * 0.92, 0.21, bz);
          bld.add(bush, flower);
        });
      } else if (tile.id === 11 || tile.id === 13) {
        // KHU D (D1) & KHU E (E1) (Khu D.jpg / Khu E.jpg): Exact color-accurate 3D model
        const label = tile.id === 11 ? 'D1' : 'E1';
        const dIvoryMat = new THREE.MeshStandardMaterial({ color: 0xf6f8e8, roughness: 0.42 });
        const dShadeIvoryMat = new THREE.MeshStandardMaterial({ color: 0xd5dac2, roughness: 0.48 });
        const dRedMat = new THREE.MeshStandardMaterial({ color: 0xc8322b, roughness: 0.4 });
        const dYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
        const dBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4596, roughness: 0.42 });
        const dDarkStepMat = new THREE.MeshStandardMaterial({ color: 0x525860, roughness: 0.55 });

        // 1. Curved Warm Pinkish-Grey Grid-Paved Courtyard Plaza
        const plazaCanvas = document.createElement('canvas');
        plazaCanvas.width = 256;
        plazaCanvas.height = 128;
        const pzCtx = plazaCanvas.getContext('2d');
        pzCtx.fillStyle = '#b6aeaa';
        pzCtx.fillRect(0, 0, 256, 128);
        pzCtx.strokeStyle = '#272b30';
        pzCtx.lineWidth = 3;
        for (let x = 0; x <= 256; x += 36) {
          pzCtx.beginPath(); pzCtx.moveTo(128 + (x - 128) * 0.65, 0); pzCtx.lineTo(x, 128); pzCtx.stroke();
        }
        for (let y = 20; y <= 128; y += 30) {
          pzCtx.beginPath(); pzCtx.moveTo(0, y); pzCtx.lineTo(256, y); pzCtx.stroke();
        }
        const courtPlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(plazaCanvas), roughness: 0.52 })
        );
        courtPlaza.position.y = 0.04;
        bld.add(courtPlaza);

        // 2. Left 3-Story Recessed Colonnade Wing (4 open balcony bays with white pillars, black railings & red/blue soffit accents)
        const leftWingCanvas = document.createElement('canvas');
        leftWingCanvas.width = 512;
        leftWingCanvas.height = 512;
        const lwCtx = leftWingCanvas.getContext('2d');
        // Shaded recessed corridor wall background
        lwCtx.fillStyle = '#cfd4be';
        lwCtx.fillRect(0, 0, 512, 512);

        // 3 floors (y: 28..172, 188..336, 352..504) x 4 bays
        const bayBounds = [[18, 108], [134, 112], [254, 114], [376, 118]];
        [28, 188, 352].forEach((fy, fIdx) => {
          const fh = 144;
          bayBounds.forEach(([bx, bw], bIdx) => {
            // Shaded ceiling soffit inside each bay
            lwCtx.fillStyle = '#7c8274';
            lwCtx.fillRect(bx, fy, bw, 28);
            // Red & Blue ceiling corner accents on middle/lower floors (matching Khu D.jpg)
            if (fIdx >= 1 && bIdx === 2) {
              lwCtx.fillStyle = '#c8322b';
              lwCtx.fillRect(bx, fy + 16, 28, 14);
            }
            if (fIdx >= 1 && bIdx === 3) {
              lwCtx.fillStyle = '#1d4596';
              lwCtx.fillRect(bx, fy + 16, 28, 14);
            }
            // Recessed teal-blue classroom windows & doors
            lwCtx.fillStyle = '#6da8c4';
            lwCtx.fillRect(bx + 24, fy + 44, bw - 44, fh - 52);
            lwCtx.strokeStyle = '#1e293b';
            lwCtx.lineWidth = 4;
            lwCtx.strokeRect(bx + 24, fy + 44, bw - 44, fh - 52);
            lwCtx.beginPath();
            lwCtx.moveTo(bx + 24 + (bw - 44) / 2, fy + 44);
            lwCtx.lineTo(bx + 24 + (bw - 44) / 2, fy + fh - 8);
            lwCtx.stroke();

            // Black horizontal balcony railings on upper 2 floors (fIdx 0 and 1)
            if (fIdx < 2) {
              lwCtx.strokeStyle = '#18181b';
              lwCtx.lineWidth = 5;
              lwCtx.strokeRect(bx, fy + fh - 38, bw, 34);
              lwCtx.beginPath();
              lwCtx.moveTo(bx, fy + fh - 20);
              lwCtx.lineTo(bx + bw, fy + fh - 20);
              lwCtx.stroke();
            }
          });
        });

        // 5 Front White Colonnade Pillars & 3 Horizontal Floor Beams overlaid in crisp ivory-white
        lwCtx.fillStyle = '#f6f8e8';
        lwCtx.fillRect(0, 0, 512, 28);
        lwCtx.fillRect(0, 168, 512, 22);
        lwCtx.fillRect(0, 332, 512, 22);
        [0, 116, 236, 358, 488].forEach(px => {
          lwCtx.fillRect(px, 0, 24, 512);
          lwCtx.strokeStyle = '#1e293b';
          lwCtx.lineWidth = 3.5;
          lwCtx.strokeRect(px, 0, 24, 512);
        });

        const leftWingMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(leftWingCanvas), roughness: 0.44 });
        const leftWingMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 0.94, 0.44),
          [dShadeIvoryMat, dShadeIvoryMat, dIvoryMat, dShadeIvoryMat, leftWingMat, dShadeIvoryMat]
        );
        leftWingMesh.position.set(-0.48, 0.51, 0.02);
        leftWingMesh.rotation.y = 0.22;
        leftWingMesh.castShadow = true;
        bld.add(leftWingMesh);

        // 3. Center Entrance Block (with 2 upper windows, Red D1/E1 sign, 2-story open staircase atrium, red inner column & projecting middle canopy)
        const centerCanvas = document.createElement('canvas');
        centerCanvas.width = 512;
        centerCanvas.height = 512;
        const ctCtx = centerCanvas.getContext('2d');
        ctCtx.fillStyle = '#f6f8e8';
        ctCtx.fillRect(0, 0, 512, 512);
        // Top cornice & panel seam lines
        ctCtx.strokeStyle = '#1e293b';
        ctCtx.lineWidth = 4;
        ctCtx.strokeRect(2, 4, 508, 22);
        ctCtx.beginPath();
        ctCtx.moveTo(0, 178); ctCtx.lineTo(512, 178);
        ctCtx.moveTo(256, 26); ctCtx.lineTo(256, 178);
        ctCtx.stroke();

        // 2 Upper Sky-Blue Reflective Square Windows above the D1/E1 sign
        [[64, 52, 132, 92], [316, 52, 132, 92]].forEach(([wx, wy, ww, wh]) => {
          ctCtx.fillStyle = '#6ec1e4';
          ctCtx.fillRect(wx, wy, ww, wh);
          // Diagonal white reflection streak
          ctCtx.fillStyle = '#bae6fd';
          ctCtx.beginPath();
          ctCtx.moveTo(wx + 18, wy + wh); ctCtx.lineTo(wx + ww - 24, wy); ctCtx.lineTo(wx + ww, wy); ctCtx.lineTo(wx + 46, wy + wh);
          ctCtx.fill();
          ctCtx.strokeStyle = '#1e293b';
          ctCtx.lineWidth = 6;
          ctCtx.strokeRect(wx, wy, ww, wh);
        });

        // Bold 3D-style Red "D1" / "E1" Sign right below the 2 upper windows (no background box!)
        ctCtx.font = '900 58px Inter, sans-serif';
        ctCtx.textAlign = 'center';
        ctCtx.lineWidth = 10;
        ctCtx.strokeStyle = '#18181b';
        ctCtx.strokeText(label, 256, 198);
        ctCtx.fillStyle = '#dc2626';
        ctCtx.fillText(label, 256, 198);

        // Deep 2-Story Open Entrance Atrium (x: 68..444, y: 214..504)
        const ax = 68, ay = 214, aw = 376, ah = 290;
        ctCtx.fillStyle = '#a3a89c';
        ctCtx.fillRect(ax, ay, aw, ah);
        // Ceiling beams inside atrium
        ctCtx.fillStyle = '#787d72';
        ctCtx.fillRect(ax, ay, aw, 46);
        ctCtx.fillRect(ax, ay + 135, aw, 36);
        // Yellow top-left corner accent & Red vertical right-side column inside the atrium (exact match to Khu D.jpg!)
        ctCtx.fillStyle = '#eab308';
        ctCtx.beginPath();
        ctCtx.moveTo(ax, ay); ctCtx.lineTo(ax + 34, ay); ctCtx.lineTo(ax, ay + 38); ctCtx.closePath();
        ctCtx.fill();
        ctCtx.fillStyle = '#c8322b';
        ctCtx.fillRect(ax + aw - 28, ay, 28, ah);
        ctCtx.strokeStyle = '#18181b';
        ctCtx.lineWidth = 4;
        ctCtx.strokeRect(ax + aw - 28, ay, 28, ah);

        // Dark-grey stepped staircases visible on the right side of both atrium levels
        ctCtx.fillStyle = '#475569';
        for (let st = 0; st < 7; st++) {
          ctCtx.fillRect(ax + aw - 118 + st * 4, ay + 78 + st * 8, 76, 7);
          ctCtx.fillRect(ax + aw - 118 + st * 4, ay + 210 + st * 10, 82, 8);
        }
        ctCtx.strokeStyle = '#18181b';
        ctCtx.lineWidth = 6;
        ctCtx.strokeRect(ax, ay, aw, ah);

        const centerMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(centerCanvas), roughness: 0.42 });
        const centerBlock = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 1.04, 0.48),
          [dShadeIvoryMat, dShadeIvoryMat, dIvoryMat, dShadeIvoryMat, centerMat, dShadeIvoryMat]
        );
        centerBlock.position.set(-0.02, 0.56, 0.04);
        centerBlock.castShadow = true;
        bld.add(centerBlock);

        // Projecting Mid-Height White Balcony/Canopy Slab across the Atrium Opening
        const midCanopy = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.075, 0.24), dIvoryMat);
        midCanopy.position.set(-0.02, 0.46, 0.30);
        midCanopy.castShadow = true;
        bld.add(midCanopy);

        // Dark-Grey Stepped Entrance Stairs at the base of the Atrium
        const darkSteps = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.22), dDarkStepMat);
        darkSteps.position.set(-0.02, 0.08, 0.31);
        bld.add(darkSteps);

        // 4. Right Curved 3-Story Wing (with 3x2 upper reflective blue windows + ground floor veranda with 1 Yellow Column & 1 Blue Column)
        const rightWingCanvas = document.createElement('canvas');
        rightWingCanvas.width = 512;
        rightWingCanvas.height = 512;
        const rwCtx = rightWingCanvas.getContext('2d');
        rwCtx.fillStyle = '#f6f8e8';
        rwCtx.fillRect(0, 0, 512, 512);
        // Panel grid lines matching the curved facade
        rwCtx.strokeStyle = '#1e293b';
        rwCtx.lineWidth = 4;
        rwCtx.strokeRect(2, 4, 508, 22);
        [176, 338].forEach(gy => {
          rwCtx.beginPath(); rwCtx.moveTo(0, gy); rwCtx.lineTo(512, gy); rwCtx.stroke();
        });
        [170, 340].forEach(gx => {
          rwCtx.beginPath(); rwCtx.moveTo(gx, 26); rwCtx.lineTo(gx, 338); rwCtx.stroke();
        });

        // 3 Columns x 2 Rows of Sky-Blue Reflective Square Windows on 2nd & 3rd Floors
        [54, 212].forEach(wy => {
          [28, 198, 368].forEach(wx => {
            rwCtx.fillStyle = '#6ec1e4';
            rwCtx.fillRect(wx, wy, 114, 88);
            rwCtx.fillStyle = '#bae6fd';
            rwCtx.beginPath();
            rwCtx.moveTo(wx + 16, wy + 88); rwCtx.lineTo(wx + 88, wy); rwCtx.lineTo(wx + 114, wy); rwCtx.lineTo(wx + 42, wy + 88);
            rwCtx.fill();
            rwCtx.strokeStyle = '#1e293b';
            rwCtx.lineWidth = 6;
            rwCtx.strokeRect(wx, wy, 114, 88);
          });
        });

        // Ground-Floor Recessed Veranda Opening (y: 356..506) with Windows & Signature Yellow + Blue Columns
        rwCtx.fillStyle = '#cfd4be';
        rwCtx.fillRect(16, 356, 476, 150);
        // Recessed ground-floor windows
        [34, 152, 272, 392].forEach(wx => {
          rwCtx.fillStyle = '#6da8c4';
          rwCtx.fillRect(wx, 388, 78, 108);
          rwCtx.strokeStyle = '#1e293b';
          rwCtx.lineWidth = 4;
          rwCtx.strokeRect(wx, 388, 78, 108);
        });
        // Signature Left Golden-Yellow Column & Right Royal-Blue Column in the Ground-Floor Veranda
        rwCtx.fillStyle = '#eab308';
        rwCtx.fillRect(136, 356, 34, 150);
        rwCtx.strokeRect(136, 356, 34, 150);
        rwCtx.fillStyle = '#1d4596';
        rwCtx.fillRect(344, 356, 34, 150);
        rwCtx.strokeRect(344, 356, 34, 150);
        rwCtx.lineWidth = 6;
        rwCtx.strokeRect(16, 356, 476, 150);

        const rightWingMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(rightWingCanvas), roughness: 0.42 });
        const rightWingMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 1.00, 0.46),
          [dShadeIvoryMat, dShadeIvoryMat, dIvoryMat, dShadeIvoryMat, rightWingMat, dShadeIvoryMat]
        );
        rightWingMesh.position.set(0.49, 0.54, 0.02);
        rightWingMesh.rotation.y = -0.18;
        rightWingMesh.castShadow = true;
        bld.add(rightWingMesh);

        // 3D Yellow & Blue Columns slightly proud of the Right Wing Ground Veranda
        const yCol = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.05), dYellowMat);
        yCol.position.set(0.36, 0.20, 0.25);
        const bCol = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.05), dBlueMat);
        bCol.position.set(0.56, 0.20, 0.21);
        bld.add(yCol, bCol);

        // 5. Sculpted Multi-Tier Bonsai Tree in Ceramic Pot in front of Khu D (#11)
        if (tile.id === 11) {
          const potGroup = new THREE.Group();
          potGroup.position.set(0.02, 0.08, 0.41);
          const potRim = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.085, 0.08, 18),
            new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.45 })
          );
          potRim.position.y = 0.05;
          const potBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.07, 0.035, 16),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
          );
          potBase.position.y = 0.015;
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.032, 0.16, 10),
            new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
          );
          trunk.position.set(0, 0.14, 0);
          trunk.rotation.z = 0.12;
          potGroup.add(potRim, potBase, trunk);

          // 3 Layered Bonsai Foliage Pads (Top center, Mid left, Mid right)
          const bonsaiMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.5 });
          [
            [0.0, 0.25, 0, 0.11, 0.055],
            [-0.08, 0.18, 0.02, 0.09, 0.045],
            [0.08, 0.16, 0.02, 0.085, 0.045]
          ].forEach(([bx, by, bz, rx, ry]) => {
            const pad = new THREE.Mesh(new THREE.SphereGeometry(rx, 14, 12), bonsaiMat);
            pad.scale.set(1.25, ry / rx, 0.95);
            pad.position.set(bx, by, bz);
            pad.castShadow = true;
            potGroup.add(pad);
          });
          bld.add(potGroup);
        }

        // 6. Foreground Green Bushes with Yellow Flowers at Left & Right Corners (matching Khu D.jpg & Khu E.jpg)
        const dBushMat = new THREE.MeshStandardMaterial({ color: 0x629632, roughness: 0.55 });
        [[-0.64, 0.40], [-0.48, 0.44], [0.64, 0.40], [0.50, 0.44]].forEach(([bx, bz], idx) => {
          const bush = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), dBushMat);
          bush.scale.set(1.25, 0.8, 0.95);
          bush.position.set(bx, 0.12, bz);
          const flw = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), dYellowMat);
          flw.position.set(bx * 0.95, 0.20, bz + 0.02);
          bld.add(bush, flw);
        });
      } else if (tile.id === 15) {
        // CĂN TIN (Căn tin.jpg): Chuẩn bảng màu & chi tiết nội thất Căn tin CƠM ĐẤM VKU (không lấy nhân vật)
        const ctTableTopMat = new THREE.MeshStandardMaterial({ color: 0x8b959e, roughness: 0.36, metalness: 0.22 });
        const ctTableRimMat = new THREE.MeshStandardMaterial({ color: 0x68727a, roughness: 0.4, metalness: 0.25 });
        const ctLegDarkMat = new THREE.MeshStandardMaterial({ color: 0x3d434a, roughness: 0.45, metalness: 0.3 });
        const ctStoolTopMat = new THREE.MeshStandardMaterial({ color: 0x7c858e, roughness: 0.38, metalness: 0.2 });
        const ctCounterBodyMat = new THREE.MeshStandardMaterial({ color: 0x6c7680, roughness: 0.4, metalness: 0.25 });
        const ctCounterFrameMat = new THREE.MeshStandardMaterial({ color: 0xa3adb8, roughness: 0.32, metalness: 0.3 });
        const ctBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.5 });
        const ctWhitePlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });

        // 1. Sàn gạch vuông màu nâu be ấm (#c9bc9c) có đường ron gạch (#8c7f65) hội tụ theo phối cảnh
        const floorCanvas = document.createElement('canvas');
        floorCanvas.width = 512;
        floorCanvas.height = 384;
        const flCtx = floorCanvas.getContext('2d');
        flCtx.fillStyle = '#c9bc9c';
        flCtx.fillRect(0, 0, 512, 384);

        // Đổ bóng nhẹ dưới chân tường và gầm bàn
        const flGrad = flCtx.createLinearGradient(0, 0, 0, 384);
        flGrad.addColorStop(0, '#b5a788');
        flGrad.addColorStop(0.35, '#c9bc9c');
        flGrad.addColorStop(1, '#d2c6a8');
        flCtx.fillStyle = flGrad;
        flCtx.fillRect(0, 0, 512, 384);

        flCtx.strokeStyle = '#8c7f65';
        flCtx.lineWidth = 3;
        [45, 98, 160, 232, 316].forEach(y => {
          flCtx.beginPath();
          flCtx.moveTo(0, y);
          flCtx.lineTo(512, y);
          flCtx.stroke();
        });
        for (let i = -1; i <= 8; i++) {
          const topX = i * 68;
          const botX = (i - 3.5) * 92 + 256;
          flCtx.beginPath();
          flCtx.moveTo(topX, 0);
          flCtx.lineTo(botX, 384);
          flCtx.stroke();
        }

        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(floorCanvas), roughness: 0.42 })
        );
        floorMesh.position.y = 0.04;
        floorMesh.receiveShadow = true;
        bld.add(floorMesh);

        // 2. Tường hậu 3 tầng màu chuẩn ảnh gốc:
        // - Trên cùng: Xanh lá mạ nhạt (#a5bf8e)
        // - Giữa: Gạch men vuông màu kem ngà (#f2ebd9) có đường kẻ mạch chữ thập ở các giao điểm
        // - Dưới cùng: Len chân tường màu đen xám (#1c1e21)
        const wallCanvas = document.createElement('canvas');
        wallCanvas.width = 1024;
        wallCanvas.height = 512;
        const wCtx = wallCanvas.getContext('2d');

        // Phần tường trên màu xanh lá mạ nhạt (#a5bf8e)
        wCtx.fillStyle = '#a5bf8e';
        wCtx.fillRect(0, 0, 1024, 118);

        // Đường viền đen ngăn cách phần tường xanh và phần gạch ốp kem
        wCtx.fillStyle = '#181a1c';
        wCtx.fillRect(0, 116, 1024, 8);

        // Phần tường giữa ốp gạch men vuông màu kem ngà (#f2ebd9)
        wCtx.fillStyle = '#f2ebd9';
        wCtx.fillRect(0, 124, 1024, 344);

        // Lưới gạch vuông kèm hiệu ứng nét gạch đứt tại các ngã tư giống hệt nét vẽ trong Căn tin.jpg
        const tileW = 64, tileH = 68;
        wCtx.strokeStyle = '#d5ccb8';
        wCtx.lineWidth = 2;
        for (let x = 0; x <= 1024; x += tileW) {
          wCtx.beginPath(); wCtx.moveTo(x, 124); wCtx.lineTo(x, 468); wCtx.stroke();
        }
        for (let y = 124; y <= 468; y += tileH) {
          wCtx.beginPath(); wCtx.moveTo(0, y); wCtx.lineTo(1024, y); wCtx.stroke();
        }
        // Dấu cộng đậm hơn ở các giao điểm viên gạch
        wCtx.strokeStyle = '#9e9582';
        wCtx.lineWidth = 2.5;
        for (let x = tileW; x < 1024; x += tileW) {
          for (let y = 124 + tileH; y < 468; y += tileH) {
            wCtx.beginPath();
            wCtx.moveTo(x - 10, y); wCtx.lineTo(x + 10, y);
            wCtx.moveTo(x, y - 10); wCtx.lineTo(x, y + 10);
            wCtx.stroke();
          }
        }

        // Len chân tường màu đen đậm (#1c1e21) có viền xám phía trên
        wCtx.fillStyle = '#525860';
        wCtx.fillRect(0, 462, 1024, 10);
        wCtx.fillStyle = '#181a1c';
        wCtx.fillRect(0, 472, 1024, 40);

        const wallTex = new THREE.CanvasTexture(wallCanvas);
        wallTex.anisotropy = 4;
        const backWall = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.86, 0.05),
          [
            new THREE.MeshStandardMaterial({ color: 0xf2ebd9 }),
            new THREE.MeshStandardMaterial({ color: 0xf2ebd9 }),
            new THREE.MeshStandardMaterial({ color: 0xa5bf8e }),
            ctBlackLineMat,
            new THREE.MeshBasicMaterial({ map: wallTex }),
            new THREE.MeshStandardMaterial({ color: 0xf2ebd9 })
          ]
        );
        backWall.position.set(0, 0.47, -0.44);
        bld.add(backWall);

        // 3. Bảng hiệu "CƠM ĐẤM" treo bên phải tường hậu (Khung nâu đỏ #8c2d24 viền đen, nền vàng nghệ #ebd05e, chữ đỏ nâu đậm #912621)
        const signCanvas = document.createElement('canvas');
        signCanvas.width = 512;
        signCanvas.height = 224;
        const sgCtx = signCanvas.getContext('2d');

        // Viền ngoài cùng màu đen
        sgCtx.fillStyle = '#141619';
        sgCtx.fillRect(0, 0, 512, 224);
        // Khung gỗ màu nâu đỏ (#8c2d24)
        sgCtx.fillStyle = '#8c2d24';
        sgCtx.fillRect(8, 8, 496, 208);
        // Viền đen trong
        sgCtx.fillStyle = '#141619';
        sgCtx.fillRect(22, 22, 468, 180);
        // Nền bảng màu vàng nghệ ấm (#ebd05e) + bóng đổ nhẹ phía trên
        sgCtx.fillStyle = '#ebd05e';
        sgCtx.fillRect(28, 28, 456, 168);
        sgCtx.fillStyle = '#d9bc4c';
        sgCtx.fillRect(28, 28, 456, 20);

        // Chữ "CƠM ĐẤM" in hoa dày đậm màu đỏ nâu (#912621) đúng chuẩn ảnh gốc
        sgCtx.fillStyle = '#912621';
        sgCtx.font = '900 78px Inter, sans-serif';
        sgCtx.textAlign = 'center';
        sgCtx.textBaseline = 'middle';
        sgCtx.fillText('CƠM ĐẤM', 256, 122);

        const signTex = new THREE.CanvasTexture(signCanvas);
        signTex.anisotropy = 4;
        const comDamSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.22, 0.035),
          [
            ctBlackLineMat, ctBlackLineMat, ctBlackLineMat, ctBlackLineMat,
            new THREE.MeshBasicMaterial({ map: signTex }),
            ctBlackLineMat
          ]
        );
        comDamSign.position.set(0.39, 0.67, -0.40);
        bld.add(comDamSign);

        // 4. Hàm dựng Dĩa Cơm Đấm 3D chi tiết (Dĩa sứ trắng + Cơm trắng + Miếng sườn nướng nâu + Chả hấp vàng + Trứng ốp la lòng đào cam + Dưa leo xanh + Chén nước mắm ớt)
        const porkRibMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.45 });
        const eggYolkMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 });
        const quicheTanMat = new THREE.MeshStandardMaterial({ color: 0xdfc18b, roughness: 0.45 });
        const cucumberMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.4 });
        const sauceMat = new THREE.MeshStandardMaterial({ color: 0xd9481e, roughness: 0.25 });

        function createComDamPlateGroup(scale = 1.0) {
          const pGrp = new THREE.Group();
          pGrp.scale.set(scale, scale, scale);

          // Dĩa sứ trắng tròn
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.014, 20), ctWhitePlateMat);
          plate.position.y = 0.007;
          pGrp.add(plate);

          // Phần cơm trắng đắp vòm bên trái
          const riceMound = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), ctWhitePlateMat);
          riceMound.scale.set(1.1, 0.65, 1.0);
          riceMound.position.set(-0.022, 0.018, 0.0);
          pGrp.add(riceMound);

          // Trứng ốp la trắng + lòng đỏ cam tươi đặt trên cơm
          const eggWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.008, 14), ctWhitePlateMat);
          eggWhite.position.set(-0.026, 0.038, -0.006);
          eggWhite.rotation.z = 0.15;
          const eggYolk = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), eggYolkMat);
          eggYolk.scale.set(1, 0.55, 1);
          eggYolk.position.set(-0.026, 0.043, -0.006);
          pGrp.add(eggWhite, eggYolk);

          // Miếng chả trứng hấp hình khối chữ nhật màu vàng kem bên trái trước
          const chaBlock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.024), quicheTanMat);
          chaBlock.position.set(-0.032, 0.022, 0.022);
          const chaTop = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.024), eggYolkMat);
          chaTop.position.set(-0.032, 0.034, 0.022);
          pGrp.add(chaBlock, chaTop);

          // Miếng sườn nướng lớn màu nâu đậm (#7c3f1d) bên phải dĩa
          const porkChop = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), porkRibMat);
          porkChop.scale.set(1.15, 0.48, 0.95);
          porkChop.position.set(0.024, 0.022, -0.004);
          porkChop.rotation.z = -0.2;
          pGrp.add(porkChop);

          // 2 lát dưa leo xanh phía sau miếng sườn
          [-0.005, 0.025].forEach(cx => {
            const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.005, 10), cucumberMat);
            slice.rotation.x = Math.PI / 3;
            slice.position.set(cx, 0.026, -0.042);
            pGrp.add(slice);
          });

          // Chén nước mắm ớt nhỏ màu trắng đặt cạnh phải trước của dĩa cơm
          const sauceBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.018, 14), ctWhitePlateMat);
          sauceBowl.position.set(0.056, 0.012, 0.036);
          const sauceTop = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.004, 14), sauceMat);
          sauceTop.position.set(0.056, 0.020, 0.036);
          pGrp.add(sauceBowl, sauceTop);

          return pGrp;
        }

        // 5. Quầy Bán Cơm Inox Có Tủ Kính Trưng Bày Ở Bên Phải (Dưới bảng hiệu CƠM ĐẤM)
        const counterGroup = new THREE.Group();
        counterGroup.position.set(0.40, 0.08, -0.14);

        // Thân quầy inox xám xanh đậm (#6c7680) + 2 chân trụ đứng hai bên
        const counterBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.24), ctCounterBodyMat);
        counterBase.position.set(0, 0.13, 0);
        counterBase.castShadow = true;
        [-0.25, 0.25].forEach(lx => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.25, 0.25), ctTableRimMat);
          leg.position.set(lx, 0.125, 0);
          counterGroup.add(leg);
        });

        // Mặt bàn quầy inox dày nhô nhẹ ra ngoài
        const counterTop = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.032, 0.28), ctTableTopMat);
        counterTop.position.set(0, 0.255, 0);
        const counterTopLip = new THREE.Mesh(new THREE.BoxGeometry(0.605, 0.01, 0.285), ctBlackLineMat);
        counterTopLip.position.set(0, 0.24, 0);
        counterGroup.add(counterBase, counterTop, counterTopLip);

        // 2 Dĩa Cơm Đấm trưng bày bên trong lồng kính của quầy
        const displayPlate1 = createComDamPlateGroup(0.95);
        displayPlate1.position.set(-0.12, 0.272, 0);
        const displayPlate2 = createComDamPlateGroup(0.95);
        displayPlate2.position.set(0.12, 0.272, 0);
        counterGroup.add(displayPlate1, displayPlate2);

        // Lồng tủ kính trưng bày thức ăn phía trên quầy (Khung viền xám bạc + Kính trong mờ có vệt phản quang trắng chéo)
        const glassCaseCanvas = document.createElement('canvas');
        glassCaseCanvas.width = 256;
        glassCaseCanvas.height = 128;
        const gcCtx = glassCaseCanvas.getContext('2d');
        gcCtx.fillStyle = 'rgba(225, 238, 245, 0.32)';
        gcCtx.fillRect(0, 0, 256, 128);
        // Vệt phản sáng trắng chéo trên mặt kính tủ bán cơm
        gcCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        [
          [35, 120, 95, 8, 26],
          [75, 120, 135, 8, 12],
          [155, 120, 215, 8, 22]
        ].forEach(([x1, y1, x2, y2, w]) => {
          gcCtx.beginPath();
          gcCtx.moveTo(x1, y1); gcCtx.lineTo(x2, y2); gcCtx.lineTo(x2 + w, y2); gcCtx.lineTo(x1 + w, y1);
          gcCtx.closePath(); gcCtx.fill();
        });
        gcCtx.strokeStyle = '#181a1c';
        gcCtx.lineWidth = 8;
        gcCtx.strokeRect(4, 4, 248, 120);

        const glassCaseFrontMat = new THREE.MeshBasicMaterial({
          map: new THREE.CanvasTexture(glassCaseCanvas),
          transparent: true
        });
        const glassCaseSideMat = new THREE.MeshStandardMaterial({
          color: 0xdbeafe,
          transparent: true,
          opacity: 0.32,
          roughness: 0.15
        });

        const glassShowcase = new THREE.Mesh(
          new THREE.BoxGeometry(0.52, 0.19, 0.22),
          [glassCaseSideMat, glassCaseSideMat, ctCounterFrameMat, glassCaseSideMat, glassCaseFrontMat, glassCaseSideMat]
        );
        glassShowcase.position.set(0, 0.365, 0);
        counterGroup.add(glassShowcase);

        // Khung viền kim loại bao quanh lồng kính
        [[-0.255, 0.105], [0.255, 0.105], [-0.255, -0.105], [0.255, -0.105]].forEach(([px, pz]) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.195, 0.018), ctCounterFrameMat);
          post.position.set(px, 0.365, pz);
          counterGroup.add(post);
        });
        const topGlassBar = new THREE.Mesh(new THREE.BoxGeometry(0.535, 0.018, 0.235), ctCounterFrameMat);
        topGlassBar.position.set(0, 0.46, 0);
        counterGroup.add(topGlassBar);

        bld.add(counterGroup);

        // 6. Hàm dựng Ghế Đẩu Inox Mặt Tròn 4 Chân Choãng (Chuẩn kiểu ghế đẩu căn tin trong ảnh)
        function createCanteenStool(sx, sz) {
          const stGrp = new THREE.Group();
          stGrp.position.set(sx, 0.08, sz);

          // Mặt ghế đẩu tròn dày màu xám thép (#7c858e) có ngấn viền đôi
          const seatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.022, 20), ctStoolTopMat);
          seatTop.position.y = 0.125;
          const seatUnder = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.014, 20), ctTableRimMat);
          seatUnder.position.y = 0.108;
          stGrp.add(seatTop, seatUnder);

          // 4 chân ống thép nghiêng choãng ra ngoài + vòng kiềng tròn ở giữa
          for (let i = 0; i < 4; i++) {
            const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.115, 8), ctLegDarkMat);
            leg.position.set(Math.cos(ang) * 0.052, 0.055, Math.sin(ang) * 0.052);
            leg.rotation.z = -Math.cos(ang) * 0.16;
            leg.rotation.x = Math.sin(ang) * 0.16;
            stGrp.add(leg);
          }
          const ringBrace = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.005, 8, 18), ctLegDarkMat);
          ringBrace.rotation.x = Math.PI / 2;
          ringBrace.position.y = 0.055;
          stGrp.add(ringBrace);

          bld.add(stGrp);
        }

        // 7. Hai Bộ Bàn Ăn Inox Ở Phía Sau (Bàn sau bên trái & Bàn sau ở giữa — không vẽ nhân vật)
        function createCanteenTable(tx, tz, width, depth, height = 0.21) {
          const tGrp = new THREE.Group();
          tGrp.position.set(tx, 0.08, tz);

          const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.024, depth), ctTableTopMat);
          top.position.y = height;
          top.castShadow = true;
          top.receiveShadow = true;

          const apron = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 0.022, depth - 0.02), ctTableRimMat);
          apron.position.y = height - 0.02;

          const rimLine = new THREE.Mesh(new THREE.BoxGeometry(width + 0.006, 0.006, depth + 0.006), ctBlackLineMat);
          rimLine.position.y = height - 0.011;
          tGrp.add(top, apron, rimLine);

          const lxOff = width / 2 - 0.025;
          const lzOff = depth / 2 - 0.025;
          [[-lxOff, -lzOff], [lxOff, -lzOff], [-lxOff, lzOff], [lxOff, lzOff]].forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.022, height - 0.01, 0.022), ctLegDarkMat);
            leg.position.set(lx, (height - 0.01) / 2, lz);
            tGrp.add(leg);
          });

          bld.add(tGrp);
          return tGrp;
        }

        // Bàn sau bên trái + 1 dĩa cơm + 2 ghế đẩu (trước & sau bàn)
        createCanteenTable(-0.50, -0.14, 0.42, 0.22, 0.21);
        const backLeftPlate = createComDamPlateGroup(0.88);
        backLeftPlate.position.set(-0.43, 0.302, -0.14);
        bld.add(backLeftPlate);
        createCanteenStool(-0.54, -0.02);
        createCanteenStool(-0.35, -0.25);

        // Bàn sau ở giữa + 1 dĩa cơm + 1 ghế đẩu phía trước
        createCanteenTable(-0.02, -0.14, 0.40, 0.22, 0.21);
        const backMidPlate = createComDamPlateGroup(0.88);
        backMidPlate.position.set(0.05, 0.302, -0.14);
        bld.add(backMidPlate);
        createCanteenStool(-0.04, -0.02);

        // 8. Bàn Ăn Lớn Ở Tiền Cảnh Bên Trái (Có 2 dĩa Cơm Đấm đầy đặn + Ống đũa muỗng gỗ + Hộp giấy ăn đỏ + Khay chanh ớt + 2 ghế đẩu — không vẽ nhân vật)
        createCanteenTable(-0.32, 0.24, 0.56, 0.26, 0.22);

        // 2 Dĩa Cơm Đấm lớn trên bàn tiền cảnh
        const frontPlateLeft = createComDamPlateGroup(1.05);
        frontPlateLeft.position.set(-0.42, 0.312, 0.23);
        const frontPlateRight = createComDamPlateGroup(1.05);
        frontPlateRight.position.set(-0.15, 0.312, 0.23);
        bld.add(frontPlateLeft, frontPlateRight);

        // Ống đựng đũa muỗng bằng gỗ vàng cam (#d4a359) + Hộp giấy ăn màu đỏ (#b91c1c) ở góc trái trước của bàn
        const woodBoxMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.42 });
        const chopstickHolder = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.085, 0.048), woodBoxMat);
        chopstickHolder.position.set(-0.54, 0.352, 0.25);
        const redNapkinPatch = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.042, 0.050), new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
        redNapkinPatch.position.set(-0.54, 0.34, 0.25);
        bld.add(chopstickHolder, redNapkinPatch);

        // Các đôi đũa nâu & muỗng inox cắm nhô lên khỏi ống đũa
        const chopstickMat = new THREE.MeshStandardMaterial({ color: 0x5c3418, roughness: 0.5 });
        for (let c = 0; c < 6; c++) {
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0025, 0.065, 6), chopstickMat);
          stick.position.set(-0.55 + (c % 3) * 0.01, 0.405, 0.245 + Math.floor(c / 3) * 0.01);
          stick.rotation.z = (c - 2.5) * 0.08;
          bld.add(stick);
        }

        // Khay đựng chanh tươi xanh & ớt đỏ đặt sát cạnh ống đũa
        const condimentTray = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.016, 0.036), sauceMat);
        condimentTray.position.set(-0.48, 0.318, 0.29);
        const limePiece = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), cucumberMat);
        limePiece.position.set(-0.495, 0.328, 0.29);
        const chiliPiece = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.024, 6), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
        chiliPiece.rotation.z = Math.PI / 2.5;
        chiliPiece.position.set(-0.468, 0.328, 0.29);
        bld.add(condimentTray, limePiece, chiliPiece);

        // 2 Ghế đẩu tròn dưới gầm bàn tiền cảnh
        createCanteenStool(-0.45, 0.33);
        createCanteenStool(-0.16, 0.33);
      } else if (tile.id === 18) {
        // ĐÀI PHUN NƯỚC (Đài phun nước.jpg): Dark-rimmed turquoise lotus pond + pink lotus flowers + twin curved white sculpture cradling a Gold Atom Sphere & 3 Gold Rings
        const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.20, 28), new THREE.MeshStandardMaterial({ color: 0x334155 }));
        outerRim.position.y = 0.10;
        const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.21, 28), new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.2 }));
        waterPool.position.y = 0.105;
        bld.add(outerRim, waterPool);

        // Pink Lotus Flowers & Green Lily Pads on water
        const lotusMat = new THREE.MeshStandardMaterial({ color: 0xec4899 });
        [[-0.36, 0.28], [-0.22, 0.42], [0.38, 0.22], [-0.42, -0.18]].forEach(([lx, lz]) => {
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12), greenMat);
          pad.position.set(lx, 0.215, lz);
          const flower = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.08, 10), lotusMat);
          flower.position.set(lx, 0.25, lz);
          bld.add(pad, flower);
        });

        // White Square Pedestal
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.28), whiteMat);
        ped.position.y = 0.26;
        bld.add(ped);

        // Twin Curved White Sculpture Blades
        [-0.08, 0.08].forEach((bx, idx) => {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.55, 16), whiteMat);
          stem.position.set(bx, 0.56, 0);
          stem.rotation.z = idx === 0 ? 0.12 : -0.12;
          const upperWing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 16), whiteMat);
          upperWing.position.set(bx * 1.9, 0.98, 0);
          upperWing.rotation.z = idx === 0 ? -0.22 : 0.22;
          bld.add(stem, upperWing);
        });

        // Gold Atom Sphere + 3 Gold Orbit Rings inside the sculpture!
        const goldAtomMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2 });
        const atomCore = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), goldAtomMat);
        atomCore.position.set(0, 0.92, 0);
        bld.add(atomCore);
        for (let r = 0; r < 3; r++) {
          const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 10, 24), goldAtomMat);
          orbit.position.set(0, 0.92, 0);
          orbit.rotation.set(r * 0.9, r * 1.1, r * 0.6);
          bld.add(orbit);
        }
      } else if (tile.id === 19) {
        // CỔNG TRƯỜNG (Cổng trường.jpg): Sloped terracotta granite VKU monolith pillar with Korean & VN flags + 3D VKU logo
        const stoneTex = createGateStoneTexture();
        const stoneSideMat = new THREE.MeshStandardMaterial({ color: 0x9a6b5b, roughness: 0.5 });
        const stoneFrontMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.4 });
        const monolith = new THREE.Mesh(
          new THREE.BoxGeometry(1.18, 1.18, 0.28),
          [stoneSideMat, stoneSideMat, stoneSideMat, stoneSideMat, stoneFrontMat, stoneFrontMat]
        );
        monolith.position.set(0, 0.60, 0);
        monolith.rotation.x = -0.08;
        monolith.castShadow = true;
        bld.add(monolith);
      } else if (tile.id === 24) {
        // KHU V (Khu V.jpg): Chuẩn bảng màu, bố cục chữ U 4 tầng, hành lang, mảng tường Vàng-Xanh & 4 bồn cây sân trong
        const kvWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f8f2, roughness: 0.36 });
        const kvShadeGreyMat = new THREE.MeshStandardMaterial({ color: 0x9aa8b5, roughness: 0.45 });
        const kvDeepCorridorMat = new THREE.MeshStandardMaterial({ color: 0x788794, roughness: 0.5 });
        const kvCurbGreyMat = new THREE.MeshStandardMaterial({ color: 0x8b959e, roughness: 0.48 });
        const kvLawnGreenMat = new THREE.MeshStandardMaterial({ color: 0x78b838, roughness: 0.48 });
        const kvLeafBrightMat = new THREE.MeshStandardMaterial({ color: 0x7cc23b, roughness: 0.44 });
        const kvLeafDarkMat = new THREE.MeshStandardMaterial({ color: 0x569422, roughness: 0.48 });
        const kvTrunkBrownMat = new THREE.MeshStandardMaterial({ color: 0x7c5836, roughness: 0.55 });
        const kvBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.5 });

        // 1. Mặt sân trong lát đá xám xanh (#c5d1db) có lưới gạch phối cảnh & đường viền cong màu xám bê tông (#8b959e) ở tiền cảnh
        const courtCanvas = document.createElement('canvas');
        courtCanvas.width = 512;
        courtCanvas.height = 512;
        const ccCtx = courtCanvas.getContext('2d');

        // Nền đường viền cong màu xám bê tông (#8b959e) ở tiền cảnh
        ccCtx.fillStyle = '#8b959e';
        ccCtx.fillRect(0, 0, 512, 512);

        // Sân gạch trung tâm màu xám xanh sáng (#c5d1db)
        ccCtx.fillStyle = '#c5d1db';
        ccCtx.beginPath();
        ccCtx.moveTo(0, 0);
        ccCtx.lineTo(512, 0);
        ccCtx.lineTo(512, 415);
        ccCtx.quadraticCurveTo(256, 488, 0, 415);
        ccCtx.closePath();
        ccCtx.fill();

        // Lưới gạch lát sân hội tụ về khối nhà cầu nối phía sau
        ccCtx.strokeStyle = '#6c7c8a';
        ccCtx.lineWidth = 2.2;
        [75, 138, 205, 275, 345, 410].forEach(y => {
          ccCtx.beginPath();
          ccCtx.moveTo(40, y);
          ccCtx.lineTo(472, y);
          ccCtx.stroke();
        });
        for (let i = 0; i <= 8; i++) {
          const topX = 165 + (i / 8) * 182;
          const botX = 20 + (i / 8) * 472;
          ccCtx.beginPath();
          ccCtx.moveTo(topX, 45);
          ccCtx.lineTo(botX, 445);
          ccCtx.stroke();
        }

        // Đường viền đen phân tách mép sân
        ccCtx.strokeStyle = '#14181f';
        ccCtx.lineWidth = 4;
        ccCtx.beginPath();
        ccCtx.moveTo(0, 415);
        ccCtx.quadraticCurveTo(256, 488, 512, 415);
        ccCtx.stroke();

        const courtPlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(courtCanvas), roughness: 0.45 })
        );
        courtPlaza.position.y = 0.04;
        courtPlaza.receiveShadow = true;
        bld.add(courtPlaza);

        // 2. Hàm tạo Texture Mặt Đứng Trong Sân Của Hai Dãy Nhà 4 Tầng (Khu V.jpg):
        // - Khung cột và lan can màu trắng kem (#f6f8f2)
        // - Chân tường tầng 1 phối mảng Vàng (#f2c641) và Xanh dương (#3178c6)
        // - Trong hành lang có các dãy cửa sổ phòng học màu Vàng (#f2c641) xen kẽ cửa Xanh dương (#2b72b8)
        // - Khoang mặt dựng lắp kính xanh dương đậm (#1d6ec2 - #3898ec) có vệt phản quang trắng chéo
        // - Đầu hồi phía trước bên trái có cầu thang bộ đi lên
        function createKhuVWingFacadeTexture(isLeftWing) {
          const wc = document.createElement('canvas');
          wc.width = 1024;
          wc.height = 512;
          const wCtx = wc.getContext('2d');

          // Nền tường/hành lang âm màu xám xanh (#93a3b1)
          wCtx.fillStyle = '#93a3b1';
          wCtx.fillRect(0, 0, 1024, 512);

          const numBays = 6;
          const bayW = 1024 / numBays;
          const floorH = 512 / 4; // 4 tầng

          for (let f = 0; f < 4; f++) {
            const fy = f * floorH;

            for (let b = 0; b < numBays; b++) {
              const bx = b * bayW;
              // Xác định khoang lắp vách kính xanh dương lớn (Tầng 3-4 phía ngoài & trung tâm như trong ảnh)
              const isCurtainGlassBay =
                (f === 1 && (b === 1 || b === 2 || b === 4)) ||
                (f === 2 && b === 4);

              if (isCurtainGlassBay) {
                // Khoang vách kính xanh dương đậm (#1d6ec2 -> #4aa3f0) có vệt phản quang trắng chéo
                const gGrad = wCtx.createLinearGradient(bx, fy, bx + bayW, fy + floorH);
                gGrad.addColorStop(0, '#1660b2');
                gGrad.addColorStop(0.55, '#2b82d9');
                gGrad.addColorStop(1, '#58aef5');
                wCtx.fillStyle = gGrad;
                wCtx.fillRect(bx + 10, fy + 10, bayW - 20, floorH - 22);

                // Vệt phản quang trắng chéo trên kính
                wCtx.fillStyle = 'rgba(255, 255, 255, 0.42)';
                wCtx.beginPath();
                wCtx.moveTo(bx + 24, fy + floorH - 14);
                wCtx.lineTo(bx + bayW * 0.58, fy + 12);
                wCtx.lineTo(bx + bayW * 0.72, fy + 12);
                wCtx.lineTo(bx + 44, fy + floorH - 14);
                wCtx.closePath();
                wCtx.fill();

                // Đố kính đen chia 3 cột
                wCtx.strokeStyle = '#14181f';
                wCtx.lineWidth = 3;
                wCtx.strokeRect(bx + 10, fy + 10, bayW - 20, floorH - 22);
                for (let c = 1; c < 3; c++) {
                  const gx = bx + 10 + (c * (bayW - 20)) / 3;
                  wCtx.beginPath();
                  wCtx.moveTo(gx, fy + 10);
                  wCtx.lineTo(gx, fy + floorH - 12);
                  wCtx.stroke();
                }
              } else {
                // Khoang hành lang âm: Trần hành lang đổ bóng xám đậm (#738392)
                wCtx.fillStyle = '#738392';
                wCtx.fillRect(bx + 10, fy + 8, bayW - 20, 26);

                // Tường trong hành lang có các ô cửa sổ màu Vàng (#f2c641) xen kẽ cửa Xanh dương (#2b72b8) đặc trưng của Khu V
                if (f >= 1) {
                  // Cầu thang bộ ở khoang đầu tiên tầng trệt dãy bên trái
                  if (isLeftWing && f === 3 && b === 0) {
                    wCtx.fillStyle = '#7c8b99';
                    wCtx.fillRect(bx + 18, fy + 24, bayW - 36, floorH - 28);
                    // Các bậc cầu thang chéo
                    wCtx.strokeStyle = '#14181f';
                    wCtx.lineWidth = 2.5;
                    for (let st = 0; st < 7; st++) {
                      const sx = bx + 22 + st * 12;
                      const sy = fy + floorH - 12 - st * 11;
                      wCtx.beginPath();
                      wCtx.moveTo(sx, sy);
                      wCtx.lineTo(sx + 48, sy);
                      wCtx.stroke();
                    }
                  } else {
                    // Cửa đi màu xanh dương (#2b72b8) viền trắng + Dãy 3 ô cửa sổ màu vàng (#f2c641)
                    wCtx.fillStyle = '#2b72b8';
                    wCtx.fillRect(bx + 20, fy + 38, 34, floorH - 46);
                    wCtx.strokeStyle = '#ffffff';
                    wCtx.lineWidth = 2.5;
                    wCtx.strokeRect(bx + 20, fy + 38, 34, floorH - 46);

                    for (let w = 0; w < 3; w++) {
                      const wx = bx + 64 + w * 28;
                      wCtx.fillStyle = (w === 1 && f === 2) ? '#2b72b8' : '#f2c641';
                      wCtx.fillRect(wx, fy + 40, 22, 42);
                      wCtx.strokeStyle = '#14181f';
                      wCtx.lineWidth = 2.5;
                      wCtx.strokeRect(wx, fy + 40, 22, 42);
                    }
                  }
                }

                // Lan can hành lang màu trắng kem (#f6f8f2) có khe thoáng & tay vịn ở các tầng lầu (f = 0, 1, 2)
                if (f < 3) {
                  wCtx.fillStyle = '#f6f8f2';
                  wCtx.fillRect(bx + 8, fy + floorH - 36, bayW - 16, 30);
                  wCtx.strokeStyle = '#14181f';
                  wCtx.lineWidth = 3;
                  wCtx.strokeRect(bx + 8, fy + floorH - 36, bayW - 16, 30);
                  // Thanh tay vịn sắt phía trên lan can
                  wCtx.beginPath();
                  wCtx.moveTo(bx + 8, fy + floorH - 44);
                  wCtx.lineTo(bx + bayW - 8, fy + floorH - 44);
                  wCtx.stroke();
                } else if (!(isLeftWing && b === 0)) {
                  // Chân tường Tầng 1 (f = 3): Phối mảng Xanh dương (#3178c6) và Vàng (#f2c641) chuẩn theo ảnh gốc
                  const blueW = (bayW - 16) * 0.36;
                  wCtx.fillStyle = '#3178c6';
                  wCtx.fillRect(bx + 8, fy + floorH - 38, blueW, 34);
                  wCtx.strokeStyle = '#14181f';
                  wCtx.lineWidth = 3;
                  wCtx.strokeRect(bx + 8, fy + floorH - 38, blueW, 34);

                  wCtx.fillStyle = '#f2c641';
                  wCtx.fillRect(bx + 8 + blueW, fy + floorH - 38, (bayW - 16) - blueW, 34);
                  wCtx.strokeRect(bx + 8 + blueW, fy + floorH - 38, (bayW - 16) - blueW, 34);
                }
              }
            }
          }

          // Hệ cột đứng & dầm ngang màu trắng kem (#f6f8f2) viền đen sắc nét chạy suốt 4 tầng
          wCtx.fillStyle = '#f6f8f2';
          wCtx.strokeStyle = '#14181f';
          wCtx.lineWidth = 3.5;

          // Dầm ngang các tầng
          [0, floorH - 8, floorH * 2 - 8, floorH * 3 - 8].forEach((by, idx) => {
            const h = idx === 0 ? 14 : 14;
            wCtx.fillRect(0, by, 1024, h);
            wCtx.strokeRect(0, by, 1024, h);
          });

          // Các trụ cột dọc chia khoang
          for (let b = 0; b <= numBays; b++) {
            const px = b === numBays ? 1006 : b * bayW;
            wCtx.fillRect(px, 0, 18, 512);
            wCtx.strokeRect(px, 0, 18, 512);
          }

          const tex = new THREE.CanvasTexture(wc);
          tex.anisotropy = 4;
          return tex;
        }

        // Mặt đầu hồi phía trước của hai dãy nhà (có hành lang âm & cửa sổ vàng ở các tầng)
        const frontGableCanvas = document.createElement('canvas');
        frontGableCanvas.width = 256;
        frontGableCanvas.height = 512;
        const fgCtx = frontGableCanvas.getContext('2d');
        fgCtx.fillStyle = '#e8ece6';
        fgCtx.fillRect(0, 0, 256, 512);
        const fH = 512 / 4;
        for (let f = 0; f < 4; f++) {
          const fy = f * fH;
          fgCtx.fillStyle = '#7c8b99';
          fgCtx.fillRect(22, fy + 16, 212, fH - 24);
          // Ô cửa sổ vàng bên trong hốc hành lang
          fgCtx.fillStyle = '#f2c641';
          fgCtx.fillRect(48, fy + 38, 72, 48);
          fgCtx.strokeStyle = '#14181f';
          fgCtx.lineWidth = 3;
          fgCtx.strokeRect(48, fy + 38, 72, 48);
          if (f < 3) {
            fgCtx.fillStyle = '#f6f8f2';
            fgCtx.fillRect(16, fy + fH - 34, 224, 28);
            fgCtx.strokeRect(16, fy + fH - 34, 224, 28);
          }
        }
        fgCtx.strokeStyle = '#14181f';
        fgCtx.lineWidth = 6;
        fgCtx.strokeRect(3, 3, 250, 506);
        const frontGableMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(frontGableCanvas), roughness: 0.4 });

        // 3. Dựng Hai Khối Nhà Dài 4 Tầng Bên Trái & Bên Phải (Hơi mở góc chữ U theo phối cảnh ảnh gốc)
        const leftWingInnerMat = new THREE.MeshStandardMaterial({ map: createKhuVWingFacadeTexture(true), roughness: 0.38 });
        const rightWingInnerMat = new THREE.MeshStandardMaterial({ map: createKhuVWingFacadeTexture(false), roughness: 0.38 });

        // Dãy nhà 4 tầng bên Trái (Mặt trong +X hướng vào sân)
        const leftWing = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.88, 0.86),
          [leftWingInnerMat, kvWhiteMat, kvWhiteMat, kvWhiteMat, frontGableMat, kvWhiteMat]
        );
        leftWing.position.set(-0.56, 0.52, 0.02);
        leftWing.rotation.y = 0.06;
        leftWing.castShadow = true;
        leftWing.receiveShadow = true;
        bld.add(leftWing);

        // Bậc tam cấp nhỏ ngay lối vào cầu thang đầu hồi bên trái
        const leftStairStep = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.12), kvCurbGreyMat);
        leftStairStep.position.set(-0.41, 0.095, 0.36);
        bld.add(leftStairStep);

        // Dãy nhà 4 tầng bên Phải (Mặt trong -X hướng vào sân)
        const rightWing = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.88, 0.86),
          [kvWhiteMat, rightWingInnerMat, kvWhiteMat, kvWhiteMat, frontGableMat, kvWhiteMat]
        );
        rightWing.position.set(0.56, 0.52, 0.02);
        rightWing.rotation.y = -0.06;
        rightWing.castShadow = true;
        rightWing.receiveShadow = true;
        bld.add(rightWing);

        // 4. Khối Nhà Cầu Nối 3 Tầng Ở Cuối Sân (4 khoang cột trắng + cửa kính xanh da trời sáng #6bb8e6 + lan can trắng + bậc tam cấp)
        const bridgeCanvas = document.createElement('canvas');
        bridgeCanvas.width = 512;
        bridgeCanvas.height = 384;
        const brCtx = bridgeCanvas.getContext('2d');
        brCtx.fillStyle = '#f6f8f2';
        brCtx.fillRect(0, 0, 512, 384);

        const brCols = 4;
        const brRows = 3;
        const brW = 512 / brCols;
        const brH = 384 / brRows;

        for (let r = 0; r < brRows; r++) {
          for (let c = 0; c < brCols; c++) {
            const x = c * brW + 14;
            const y = r * brH + 14;
            const w = brW - 28;
            const h = brH - 24;

            // Kính xanh da trời sáng (#6bb8e6)
            brCtx.fillStyle = '#6bb8e6';
            brCtx.fillRect(x, y, w, h);
            // Vệt phản quang trắng trên kính
            brCtx.fillStyle = 'rgba(255, 255, 255, 0.45)';
            brCtx.beginPath();
            brCtx.moveTo(x + 8, y + h);
            brCtx.lineTo(x + w * 0.65, y);
            brCtx.lineTo(x + w * 0.85, y);
            brCtx.lineTo(x + 24, y + h);
            brCtx.closePath();
            brCtx.fill();

            brCtx.strokeStyle = '#14181f';
            brCtx.lineWidth = 3;
            brCtx.strokeRect(x, y, w, h);

            // Thanh lan can trắng ngang ở 2 tầng trên (r = 0, 1)
            if (r < 2) {
              brCtx.fillStyle = '#f6f8f2';
              brCtx.fillRect(x - 4, y + h - 22, w + 8, 22);
              brCtx.strokeRect(x - 4, y + h - 22, w + 8, 22);
            }
          }
        }
        brCtx.strokeStyle = '#14181f';
        brCtx.lineWidth = 6;
        brCtx.strokeRect(3, 3, 506, 378);

        const bridgeFrontMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(bridgeCanvas), roughness: 0.38 });
        const bridgeBlock = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.56, 0.22),
          [kvWhiteMat, kvWhiteMat, kvWhiteMat, kvWhiteMat, bridgeFrontMat, kvWhiteMat]
        );
        bridgeBlock.position.set(0, 0.36, -0.34);
        bridgeBlock.castShadow = true;
        bld.add(bridgeBlock);

        // Bậc thềm tam cấp dài trước khối nhà cầu nối phía sau
        const backSteps = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.035, 0.08), kvCurbGreyMat);
        backSteps.position.set(0, 0.095, -0.21);
        bld.add(backSteps);

        // 5. Bốn Bồn Cỏ Hình Chữ Nhật Viền Đá Xám & 4 Cây Xanh Tán Tròn Xếp Lớp Trong Sân (2 cây lớn tiền cảnh + 2 cây nhỏ hậu cảnh đúng theo ảnh Khu V.jpg)
        function addCourtyardTreePlanter(px, pz, bedW, bedD, treeScale) {
          const group = new THREE.Group();
          group.position.set(px, 0.08, pz);

          // Bồn đá viền xám (#8b959e) + mặt cỏ xanh non (#78b838)
          const curb = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.028, bedD), kvCurbGreyMat);
          curb.position.y = 0.014;
          const grass = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.03, 0.032, bedD - 0.03), kvLawnGreenMat);
          grass.position.y = 0.016;
          group.add(curb, grass);

          // Thân cây gỗ nâu (#7c5836) có 2 nhánh chạc chữ Y trên đỉnh
          const trunkH = 0.18 * treeScale;
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018 * treeScale, 0.028 * treeScale, trunkH, 10),
            kvTrunkBrownMat
          );
          trunk.position.y = 0.02 + trunkH / 2;
          trunk.castShadow = true;
          group.add(trunk);

          // Tán lá tròn xếp nhiều cụm cầu 2 sắc độ (Xanh cốm sáng #7cc23b ở trên & Xanh lá đậm #569422 ở dưới) giống nét vẽ cel-shading trong ảnh
          const crownY = 0.02 + trunkH + 0.06 * treeScale;
          const mainCrown = new THREE.Mesh(new THREE.SphereGeometry(0.115 * treeScale, 14, 14), kvLeafBrightMat);
          mainCrown.scale.set(1.15, 0.92, 1.05);
          mainCrown.position.set(0, crownY, 0);
          mainCrown.castShadow = true;
          group.add(mainCrown);

          const subClusters = [
            [-0.065, -0.02, 0.03, 0.078, kvLeafDarkMat],
            [0.065, -0.02, 0.02, 0.075, kvLeafDarkMat],
            [0.0, 0.055, 0.01, 0.082, kvLeafBrightMat],
            [-0.04, 0.03, -0.04, 0.072, kvLeafBrightMat],
            [0.045, 0.02, 0.04, 0.070, kvLeafBrightMat]
          ];
          subClusters.forEach(([cx, cy, cz, cr, mat]) => {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(cr * treeScale, 12, 12), mat);
            puff.position.set(cx * treeScale, crownY + cy * treeScale, cz * treeScale);
            puff.castShadow = true;
            group.add(puff);
          });

          bld.add(group);
        }

        // 2 bồn cây lớn ở tiền cảnh (trái & phải) + 2 bồn cây nhỏ hơn ở phía sau gần cầu nối
        addCourtyardTreePlanter(-0.22, 0.23, 0.24, 0.16, 1.15);
        addCourtyardTreePlanter(0.23,  0.23, 0.22, 0.16, 0.96);
        addCourtyardTreePlanter(-0.16, -0.05, 0.18, 0.13, 0.72);
        addCourtyardTreePlanter(0.18,  -0.05, 0.18, 0.13, 0.72);
      } else if (tile.id === 26) {
        // HỘI TRƯỜNG TRÒN (Hội trường tròn.jpg): Chuẩn bảng màu & chi tiết sân khấu BÉT WEB DESIGN (không lấy nhân vật)
        const audCrimsonWallMat = new THREE.MeshStandardMaterial({ color: 0xb01207, roughness: 0.44 });
        const audDarkCrimsonMat = new THREE.MeshStandardMaterial({ color: 0x8f0d04, roughness: 0.48 });
        const audStageGreyMat = new THREE.MeshStandardMaterial({ color: 0x9b9b9b, roughness: 0.45 });
        const audBlackFrameMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.35 });

        // 1. Sàn sân khấu màu xám (#9b9b9b) có đường viền đen sát chân tường
        const stageFloor = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.11, 0.94), audStageGreyMat);
        stageFloor.position.set(0, 0.055, 0);
        stageFloor.receiveShadow = true;
        bld.add(stageFloor);

        // 2. Tường hậu đỏ thẫm (#b01207) & Hai vách tường cánh gà 2 bên có kẻ ô ngang màu đen
        const sidePanelCanvas = document.createElement('canvas');
        sidePanelCanvas.width = 128;
        sidePanelCanvas.height = 256;
        const spCtx = sidePanelCanvas.getContext('2d');
        spCtx.fillStyle = '#9c0f06';
        spCtx.fillRect(0, 0, 128, 256);
        spCtx.strokeStyle = '#180402';
        spCtx.lineWidth = 4;
        spCtx.strokeRect(2, 2, 124, 252);
        [64, 128, 192].forEach(y => {
          spCtx.beginPath();
          spCtx.moveTo(0, y);
          spCtx.lineTo(128, y);
          spCtx.stroke();
        });
        const sideWallMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(sidePanelCanvas), roughness: 0.46 });

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.92, 0.08), audCrimsonWallMat);
        backWall.position.set(0, 0.54, -0.38);
        backWall.castShadow = true;
        bld.add(backWall);

        [-0.67, 0.67].forEach((wx, idx) => {
          const wingWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.92, 0.46),
            [sideWallMat, sideWallMat, audDarkCrimsonMat, audDarkCrimsonMat, sideWallMat, sideWallMat]
          );
          wingWall.position.set(wx, 0.54, -0.20);
          wingWall.rotation.y = idx === 0 ? 0.22 : -0.22;
          wingWall.castShadow = true;
          bld.add(wingWall);
        });

        // 3. Màn hình LED chính giữa: Nền trắng, viền đen, đầy đủ bố cục "BÉT WEB DESIGN" & cụm logo
        const ledCanvas = document.createElement('canvas');
        ledCanvas.width = 1024;
        ledCanvas.height = 576;
        const lCtx = ledCanvas.getContext('2d');

        // Nền trắng màn chiếu & khung viền đen dày
        lCtx.fillStyle = '#ffffff';
        lCtx.fillRect(0, 0, 1024, 576);
        lCtx.strokeStyle = '#0f172a';
        lCtx.lineWidth = 14;
        lCtx.strokeRect(7, 7, 1010, 562);

        // --- Cụm Header trên cùng: Logo VKU bên trái + Tên trường 3 ngôn ngữ bên phải ---
        lCtx.font = '900 58px Inter, sans-serif';
        lCtx.textAlign = 'left';
        lCtx.fillStyle = '#d9232a';
        lCtx.fillText('V', 280, 92);
        lCtx.fillStyle = '#f2b705';
        lCtx.fillText('K', 320, 92);
        lCtx.fillStyle = '#0054a6';
        lCtx.fillText('U', 362, 92);
        // Cánh cung vàng dưới chữ VKU ở header
        lCtx.strokeStyle = '#f2b705';
        lCtx.lineWidth = 5;
        lCtx.beginPath();
        lCtx.moveTo(278, 104);
        lCtx.quadraticCurveTo(338, 94, 398, 104);
        lCtx.stroke();

        // Chữ tiêu đề trường bên phải logo VKU
        lCtx.textAlign = 'center';
        lCtx.fillStyle = '#0054a6';
        lCtx.font = '800 15px Inter, sans-serif';
        lCtx.fillText('ĐẠI HỌC ĐÀ NẴNG', 575, 48);
        lCtx.fillStyle = '#d9232a';
        lCtx.font = '900 16px Inter, sans-serif';
        lCtx.fillText('TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN VÀ TRUYỀN THÔNG VIỆT - HÀN', 575, 70);
        lCtx.fillStyle = '#e6a800';
        lCtx.font = '800 12px Inter, sans-serif';
        lCtx.fillText('VIETNAM - KOREA UNIVERSITY OF INFORMATION AND COMMUNICATION TECHNOLOGY', 575, 88);
        lCtx.fillStyle = '#0054a6';
        lCtx.font = '800 14px Inter, sans-serif';
        lCtx.fillText('한·베정보통신기술대학교', 575, 108);

        // --- Dòng chữ chính giữa: "BÉT WEB DESIGN" (In nghiêng đậm: BÉT đỏ, WEB vàng, DESIGN xanh dương) ---
        lCtx.save();
        lCtx.font = 'italic 900 94px Inter, sans-serif';
        lCtx.textAlign = 'left';
        lCtx.fillStyle = '#e01e26';
        lCtx.fillText('BÉT', 96, 295);
        lCtx.fillStyle = '#ffc400';
        lCtx.fillText('WEB', 310, 295);
        lCtx.fillStyle = '#005be2';
        lCtx.fillText('DESIGN', 558, 295);
        lCtx.restore();

        // --- Cụm 3 Logo ở giữa dưới: ĐH Đà Nẵng (trái) - VKU (giữa) - KOICA (phải) ---
        // Logo 1: Khung vuông xanh dương Đại học Đà Nẵng
        lCtx.strokeStyle = '#1e3a8a';
        lCtx.lineWidth = 3;
        lCtx.strokeRect(388, 366, 56, 62);
        lCtx.fillStyle = '#0054a6';
        lCtx.beginPath();
        lCtx.arc(416, 397, 20, -Math.PI * 0.5, Math.PI * 0.65);
        lCtx.fill();
        lCtx.fillStyle = '#ffffff';
        lCtx.beginPath();
        lCtx.arc(412, 399, 10, 0, Math.PI * 2);
        lCtx.fill();
        lCtx.fillStyle = '#0054a6';
        lCtx.font = '900 9px Inter, sans-serif';
        lCtx.textAlign = 'center';
        lCtx.fillText('ĐHĐN', 416, 402);

        // Logo 2: VKU ở giữa
        lCtx.font = '900 44px Inter, sans-serif';
        lCtx.textAlign = 'left';
        lCtx.fillStyle = '#d9232a';
        lCtx.fillText('V', 468, 405);
        lCtx.fillStyle = '#f2b705';
        lCtx.fillText('K', 498, 405);
        lCtx.fillStyle = '#0054a6';
        lCtx.fillText('U', 530, 405);
        lCtx.strokeStyle = '#f2b705';
        lCtx.lineWidth = 4;
        lCtx.beginPath();
        lCtx.moveTo(466, 415);
        lCtx.quadraticCurveTo(512, 406, 558, 415);
        lCtx.stroke();

        // Logo 3: KOICA bên phải
        lCtx.fillStyle = '#1e3a8a';
        lCtx.font = '900 28px Inter, sans-serif';
        lCtx.textAlign = 'left';
        lCtx.fillText('KOICA', 580, 404);
        lCtx.fillStyle = '#475569';
        lCtx.font = '700 8px Inter, sans-serif';
        lCtx.fillText('Korea International', 582, 416);
        lCtx.fillText('Cooperation Agency', 582, 426);

        // --- Dải ruy-băng mũi tên 3 màu (Đỏ - Vàng - Xanh dương) sát cạnh dưới màn hình ---
        const barY = 516, barH = 30;
        // Thanh Đỏ bên trái
        lCtx.fillStyle = '#e01e26';
        lCtx.beginPath();
        lCtx.moveTo(14, barY);
        lCtx.lineTo(680, barY);
        lCtx.lineTo(698, barY + barH / 2);
        lCtx.lineTo(680, barY + barH);
        lCtx.lineTo(14, barY + barH);
        lCtx.closePath();
        lCtx.fill();

        // Mũi tên Vàng ở giữa
        lCtx.fillStyle = '#ffc400';
        lCtx.beginPath();
        lCtx.moveTo(702, barY);
        lCtx.lineTo(848, barY);
        lCtx.lineTo(866, barY + barH / 2);
        lCtx.lineTo(848, barY + barH);
        lCtx.lineTo(702, barY + barH);
        lCtx.lineTo(720, barY + barH / 2);
        lCtx.closePath();
        lCtx.fill();

        // Mũi tên Xanh dương bên phải
        lCtx.fillStyle = '#005be2';
        lCtx.beginPath();
        lCtx.moveTo(870, barY);
        lCtx.lineTo(1010, barY);
        lCtx.lineTo(1010, barY + barH);
        lCtx.lineTo(870, barY + barH);
        lCtx.lineTo(888, barY + barH / 2);
        lCtx.closePath();
        lCtx.fill();

        const ledTex = new THREE.CanvasTexture(ledCanvas);
        ledTex.anisotropy = 4;
        const ledFrontMat = new THREE.MeshBasicMaterial({ map: ledTex });

        const screenMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.10, 0.62, 0.05),
          [audBlackFrameMat, audBlackFrameMat, audBlackFrameMat, audBlackFrameMat, ledFrontMat, audBlackFrameMat]
        );
        screenMesh.position.set(0, 0.58, -0.33);
        bld.add(screenMesh);

        // 4. Bục phát biểu bằng gỗ nâu đỏ (#a8422b - #8c331f) đặt bên phải sân khấu + Laptop xám đen trên bục (không vẽ nhân vật)
        const podiumWoodMat = new THREE.MeshStandardMaterial({ color: 0xa8422b, roughness: 0.42 });
        const podiumDarkWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c2816, roughness: 0.48 });
        const podiumBaseMat = new THREE.MeshStandardMaterial({ color: 0x525860, roughness: 0.5 });

        const podiumGroup = new THREE.Group();
        podiumGroup.position.set(0.40, 0.11, -0.04);

        // Đế bục màu xám đậm
        const podFoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.14), podiumBaseMat);
        podFoot.position.y = 0.012;
        // Thân trụ gỗ đứng có sọc vân dọc
        const podPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.10), podiumWoodMat);
        podPillar.position.y = 0.13;
        const podCenterStripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.105), podiumDarkWoodMat);
        podCenterStripe.position.y = 0.13;
        // Mặt bàn bục phát biểu loe rộng phía trên
        const podDesk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.16), podiumWoodMat);
        podDesk.position.y = 0.255;
        const podTopLip = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.018, 0.17), podiumDarkWoodMat);
        podTopLip.position.y = 0.282;

        // Chiếc Laptop màu xám đen đặt trên bục phát biểu
        const laptopMat = new THREE.MeshStandardMaterial({ color: 0x2d333b, metalness: 0.35, roughness: 0.35 });
        const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.012, 0.08), laptopMat);
        lapBase.position.set(-0.02, 0.295, 0.01);
        const lapScreen = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.075, 0.012), laptopMat);
        lapScreen.position.set(-0.02, 0.332, -0.025);
        lapScreen.rotation.x = -0.22;

        podiumGroup.add(podFoot, podPillar, podCenterStripe, podDesk, podTopLip, lapBase, lapScreen);
        bld.add(podiumGroup);

        // 5. Dãy 7 ghế hội trường bọc nệm đỏ tươi (#d91b11) bo tròn đầu ở tiền cảnh, có viền bóng sáng hồng cam (#f25c54) trên đỉnh ghế
        const seatRedMat = new THREE.MeshStandardMaterial({ color: 0xd1190f, roughness: 0.34 });
        const seatHighlightMat = new THREE.MeshStandardMaterial({ color: 0xeb5347, roughness: 0.28 });
        const seatOutlineMat = new THREE.MeshStandardMaterial({ color: 0x180504, roughness: 0.5 });

        for (let s = -3; s <= 3; s++) {
          const sx = s * 0.205;
          const seatGrp = new THREE.Group();
          seatGrp.position.set(sx, 0.08, 0.37);

          // Thân lưng ghế hội trường
          const backLower = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.092, 0.16, 18), seatRedMat);
          backLower.scale.set(1.0, 1.0, 0.52);
          backLower.position.y = 0.08;

          // Đỉnh lưng ghế bo vòm tròn
          const backDome = new THREE.Mesh(new THREE.SphereGeometry(0.096, 18, 14), seatRedMat);
          backDome.scale.set(1.0, 0.88, 0.52);
          backDome.position.y = 0.16;

          // Vệt phản sáng màu đỏ cam nhạt trên đỉnh vòm ghế (khớp nét vẽ cel-shading trong ảnh gốc)
          const domeHighlight = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 10), seatHighlightMat);
          domeHighlight.scale.set(1.0, 0.55, 0.42);
          domeHighlight.position.set(-0.01, 0.195, -0.008);

          // Khe viền đen ngăn cách giữa các ghế
          const dividerLine = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.22, 0.11), seatOutlineMat);
          dividerLine.position.set(0.102, 0.10, 0);

          seatGrp.add(backLower, backDome, domeHighlight);
          if (s < 3) seatGrp.add(dividerLine);
          bld.add(seatGrp);
        }
      } else if (tile.id === 14) {
        // SÂN BÓNG RỔ (Sân bóng rổ.jpg): Royal blue court with white markings + 2 black-post basketball hoops with white backboards & orange rims
        const c = document.createElement('canvas');
        c.width = 256; c.height = 160;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0369a1';
        ctx.fillRect(0, 0, 256, 160);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(10, 10, 236, 140);
        ctx.beginPath();
        ctx.moveTo(128, 10); ctx.lineTo(128, 150);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(128, 80, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(10, 80, 48, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(246, 80, 48, Math.PI / 2, -Math.PI / 2);
        ctx.stroke();
        const courtTex = new THREE.CanvasTexture(c);

        const courtMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.42, 0.10, 0.92),
          new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.4 })
        );
        courtMesh.position.y = 0.05;
        bld.add(courtMesh);

        const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 });
        const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c });
        [-0.62, 0.62].forEach((hx, idx) => {
          const pole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.06), postMat);
          pole.position.set(hx, 0.36, 0);
          const board = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.46), whiteMat);
          board.position.set(hx + (idx === 0 ? 0.08 : -0.08), 0.66, 0);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 10, 20), orangeMat);
          rim.rotation.x = Math.PI / 2;
          rim.position.set(hx + (idx === 0 ? 0.16 : -0.16), 0.56, 0);
          bld.add(pole, board, rim);
        });
      } else if (tile.id === 16) {
        // PHÒNG BẢO VỆ (Phòng bảo vệ.jpg): Chuẩn bảng màu tường mạch điện xanh navy, 6 màn hình xanh neon khung bạc, bàn điều khiển cong đa nút bấm & ghế đỏ viền vàng (không lấy nhân vật)
        const secDarkFloorMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.48 });
        const secBezelSilverMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.38, roughness: 0.32 });
        const secBezelDarkMat = new THREE.MeshStandardMaterial({ color: 0x38414a, metalness: 0.3, roughness: 0.42 });
        const secConsoleBodyMat = new THREE.MeshStandardMaterial({ color: 0x8e9aa8, metalness: 0.28, roughness: 0.36 });
        const secConsoleWellMat = new THREE.MeshStandardMaterial({ color: 0x323942, roughness: 0.48 });
        const secChairRedMat = new THREE.MeshStandardMaterial({ color: 0xc91414, roughness: 0.36 });
        const secChairDarkRedMat = new THREE.MeshStandardMaterial({ color: 0x8a0b0b, roughness: 0.42 });
        const secChairGoldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf5b800, roughness: 0.32 });
        const secBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.5 });

        // 1. Sàn phòng điều khiển màu xám đen đậm (#161b24)
        const roomBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.96), secDarkFloorMat);
        roomBase.position.y = 0.04;
        roomBase.receiveShadow = true;
        bld.add(roomBase);

        // 2. Tường Hậu Cong Màu Xanh Navy Đậm (#091945) Có Họa Tiết Mạch Điện Tử Xanh Cyan (#0077b6) & Tím Than Giữa Các Khe Màn Hình
        const wallCanvas = document.createElement('canvas');
        wallCanvas.width = 1024;
        wallCanvas.height = 512;
        const wCtx = wallCanvas.getContext('2d');

        // Nền xanh navy đậm ở hai cánh và xanh tím đậm (#1d1e4e) ở vùng trung tâm sau màn hình
        const bgGrad = wCtx.createLinearGradient(0, 0, 1024, 0);
        bgGrad.addColorStop(0, '#071640');
        bgGrad.addColorStop(0.28, '#171d52');
        bgGrad.addColorStop(0.5, '#23205c');
        bgGrad.addColorStop(0.72, '#171d52');
        bgGrad.addColorStop(1, '#071640');
        wCtx.fillStyle = bgGrad;
        wCtx.fillRect(0, 0, 1024, 512);

        // Các đường mạch điện tử (Circuit board traces & nodes) màu xanh cyan (#0088cc) ở hai bên tường và khe giữa
        wCtx.strokeStyle = '#0088cc';
        wCtx.fillStyle = '#0099e6';
        wCtx.lineWidth = 5;
        wCtx.lineCap = 'round';
        const circuitPaths = [
          [[0, 90], [65, 90], [95, 120], [140, 120]],
          [[0, 180], [50, 180], [85, 145], [130, 145]],
          [[0, 290], [70, 290], [105, 325], [150, 325]],
          [[0, 390], [55, 390], [95, 430], [145, 430]],
          [[1024, 85], [955, 85], [920, 120], [875, 120]],
          [[1024, 195], [965, 195], [930, 230], [880, 230]],
          [[1024, 310], [950, 310], [915, 345], [865, 345]],
          [[1024, 410], [960, 410], [925, 445], [880, 445]]
        ];
        circuitPaths.forEach(pts => {
          wCtx.beginPath();
          pts.forEach(([px, py], idx) => {
            if (idx === 0) wCtx.moveTo(px, py);
            else wCtx.lineTo(px, py);
          });
          wCtx.stroke();
          const last = pts[pts.length - 1];
          wCtx.beginPath();
          wCtx.arc(last[0], last[1], 7, 0, Math.PI * 2);
          wCtx.fill();
        });

        // Các vạch thang ngang màu xanh tím giữa khe các màn hình
        wCtx.strokeStyle = '#3b429f';
        wCtx.lineWidth = 4;
        for (let y = 40; y < 480; y += 22) {
          wCtx.beginPath();
          wCtx.moveTo(295, y); wCtx.lineTo(340, y);
          wCtx.moveTo(684, y); wCtx.lineTo(729, y);
          wCtx.stroke();
        }

        const wallTex = new THREE.CanvasTexture(wallCanvas);
        wallTex.anisotropy = 4;
        const wallMat = new THREE.MeshBasicMaterial({ map: wallTex });

        // Dựng tường hậu gồm 3 tấm ghép vòng cung ôm quanh phòng điều khiển
        const backCenterWall = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.90, 0.04), [secDarkFloorMat, secDarkFloorMat, secDarkFloorMat, secDarkFloorMat, wallMat, secDarkFloorMat]);
        backCenterWall.position.set(0, 0.49, -0.42);
        bld.add(backCenterWall);

        [-0.56, 0.56].forEach((wx, idx) => {
          const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.90, 0.04), [secDarkFloorMat, secDarkFloorMat, secDarkFloorMat, secDarkFloorMat, wallMat, secDarkFloorMat]);
          sideWall.position.set(wx, 0.49, -0.32);
          sideWall.rotation.y = idx === 0 ? 0.42 : -0.42;
          bld.add(sideWall);
        });

        // 3. Trần Vòm Kỹ Thuật Phía Trên (Màu xám đen #2b3038 có các dải đèn trần trắng sáng đan chéo như đỉnh ảnh gốc)
        const ceilingCanvas = document.createElement('canvas');
        ceilingCanvas.width = 512;
        ceilingCanvas.height = 160;
        const clCtx = ceilingCanvas.getContext('2d');
        clCtx.fillStyle = '#2b3038';
        clCtx.fillRect(0, 0, 512, 160);
        // Ô металлик xám sáng ở giữa trần
        clCtx.fillStyle = '#7c858e';
        clCtx.beginPath();
        clCtx.moveTo(175, 0); clCtx.lineTo(337, 0); clCtx.lineTo(315, 110); clCtx.lineTo(197, 110);
        clCtx.closePath(); clCtx.fill();
        // Các dải đèn LED trắng sáng hội tụ trên trần
        clCtx.strokeStyle = '#f8fafc';
        clCtx.lineWidth = 10;
        [
          [75, 0, 155, 125], [175, 0, 197, 125], [337, 0, 315, 125], [437, 0, 357, 125],
          [0, 55, 195, 130], [512, 55, 317, 130]
        ].forEach(([x1, y1, x2, y2]) => {
          clCtx.beginPath(); clCtx.moveTo(x1, y1); clCtx.lineTo(x2, y2); clCtx.stroke();
        });
        clCtx.strokeStyle = '#0b0e14';
        clCtx.lineWidth = 5;
        clCtx.strokeRect(2, 2, 508, 156);

        const ceilingCanopy = new THREE.Mesh(
          new THREE.BoxGeometry(1.46, 0.04, 0.36),
          [
            secBezelDarkMat, secBezelDarkMat, secDarkFloorMat,
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ceilingCanvas) }),
            secBezelDarkMat, secBezelDarkMat
          ]
        );
        ceilingCanopy.position.set(0, 0.93, -0.26);
        ceilingCanopy.rotation.x = 0.16;
        bld.add(ceilingCanopy);

        // 4. Hệ 6 Màn Hình Giám Sát CCTV (2 Hàng x 3 Cột) Xếp Vòng Cung:
        // - Mặt màn hình màu Xanh Lá Cây Neon (#14f119) cực chuẩn ảnh gốc
        // - Khung viền kim loại xám bạc dày (#9aa6b2 - #d0d7de) có viền đen sắc nét trong & ngoài
        function createGreenCCTVMonitorTexture() {
          const mc = document.createElement('canvas');
          mc.width = 256;
          mc.height = 192;
          const mCtx = mc.getContext('2d');

          // Viền đen ngoài cùng
          mCtx.fillStyle = '#0b0e14';
          mCtx.fillRect(0, 0, 256, 192);

          // Khung bezel kim loại xám bạc có chuyển sắc sáng-tối
          const bGrad = mCtx.createLinearGradient(0, 0, 256, 192);
          bGrad.addColorStop(0, '#d8e0e8');
          bGrad.addColorStop(0.5, '#9aa6b2');
          bGrad.addColorStop(1, '#525c66');
          mCtx.fillStyle = bGrad;
          mCtx.fillRect(5, 5, 246, 182);

          // Viền đen bên trong sát mép màn hình
          mCtx.fillStyle = '#0b0e14';
          mCtx.fillRect(18, 18, 220, 156);

          // Lòng màn hình xanh lá neon (#14f119) có viền bóng xanh đậm (#0ea812) sát mép trên/trái
          mCtx.fillStyle = '#0ea812';
          mCtx.fillRect(23, 23, 210, 146);
          mCtx.fillStyle = '#18f21d';
          mCtx.fillRect(28, 28, 202, 138);

          const tex = new THREE.CanvasTexture(mc);
          tex.anisotropy = 4;
          return tex;
        }

        const cctvScreenMat = new THREE.MeshBasicMaterial({ map: createGreenCCTVMonitorTexture() });

        const monitorCols = [
          { x: -0.45, z: -0.27, rotY: 0.36, w: 0.38 },
          { x:  0.00, z: -0.35, rotY: 0.00, w: 0.44 },
          { x:  0.45, z: -0.27, rotY: -0.36, w: 0.38 }
        ];
        const monitorRows = [
          { y: 0.40, h: 0.25, tiltX: 0.03 },
          { y: 0.69, h: 0.28, tiltX: 0.08 }
        ];

        monitorCols.forEach(col => {
          monitorRows.forEach(row => {
            const monMesh = new THREE.Mesh(
              new THREE.BoxGeometry(col.w, row.h, 0.04),
              [secBezelDarkMat, secBezelDarkMat, secBezelSilverMat, secBezelDarkMat, cctvScreenMat, secBezelDarkMat]
            );
            monMesh.position.set(col.x, row.y, col.z);
            monMesh.rotation.y = col.rotY;
            monMesh.rotation.x = row.tiltX;
            monMesh.castShadow = true;
            bld.add(monMesh);
          });
        });

        // 5. Bàn Điều Khiển Trung Tâm Uốn Cong Hình Chữ U (Curved Command Console):
        // Gồm 5 đoạn ghép vòng cung ôm quanh vị trí ngồi, mặt nghiêng có 4 cụm bàn phím ma trận 4x4 (Đỏ-Cam-Vàng-Xanh lá) xen kẽ 5 màn hình cảm ứng xám xanh (#8ea4b8)
        function createConsolePanelTexture(panelType) {
          // panelType: 'buttons_screen' | 'center_dual' | 'side_wing'
          const cc = document.createElement('canvas');
          cc.width = 256;
          cc.height = 160;
          const cCtx = cc.getContext('2d');

          // Nền mặt bàn điều khiển màu xám bạc (#aebac6)
          cCtx.fillStyle = '#aebac6';
          cCtx.fillRect(0, 0, 256, 160);
          cCtx.strokeStyle = '#0b0e14';
          cCtx.lineWidth = 6;
          cCtx.strokeRect(3, 3, 250, 154);

          // Hàm vẽ bảng ma trận nút bấm vuông 4x4 đủ màu (Đỏ #e02424, Cam #f97316, Vàng #facc15, Xanh rêu #4d7c0f)
          function drawButtonMatrix(bx, by, bw, bh) {
            cCtx.fillStyle = '#1e242b';
            cCtx.fillRect(bx, by, bw, bh);
            cCtx.strokeStyle = '#0b0e14';
            cCtx.lineWidth = 3;
            cCtx.strokeRect(bx, by, bw, bh);

            const btnColors = [
              ['#d97706', '#facc15', '#dc2626', '#4d7c0f'],
              ['#4d7c0f', '#ea580c', '#d97706', '#65a30d'],
              ['#dc2626', '#facc15', '#ea580c', '#b91c1c'],
              ['#eab308', '#4d7c0f', '#facc15', '#dc2626']
            ];
            const cw = (bw - 10) / 4;
            const ch = (bh - 10) / 4;
            for (let r = 0; r < 4; r++) {
              for (let c = 0; c < 4; c++) {
                cCtx.fillStyle = btnColors[r][c];
                cCtx.fillRect(bx + 5 + c * cw + 1, by + 5 + r * ch + 1, cw - 3, ch - 3);
              }
            }
          }

          // Hàm vẽ màn hình cảm ứng phụ màu xám xanh (#879eb0) có giao diện kỹ thuật mờ
          function drawTouchDisplay(dx, dy, dw, dh) {
            cCtx.fillStyle = '#7e95a8';
            cCtx.fillRect(dx, dy, dw, dh);
            cCtx.fillStyle = '#9bb2c4';
            cCtx.fillRect(dx + 6, dy + 6, dw * 0.55, dh - 12);
            cCtx.fillStyle = '#5c7285';
            cCtx.fillRect(dx + 12, dy + 16, dw * 0.4, 8);
            cCtx.fillRect(dx + 12, dy + 32, dw * 0.65, 6);
            cCtx.fillRect(dx + 12, dy + 46, dw * 0.5, 6);
            cCtx.strokeStyle = '#1e293b';
            cCtx.lineWidth = 4;
            cCtx.strokeRect(dx, dy, dw, dh);
          }

          if (panelType === 'left_mid') {
            drawButtonMatrix(16, 22, 86, 116);
            drawTouchDisplay(114, 22, 126, 116);
          } else if (panelType === 'right_mid') {
            drawTouchDisplay(16, 22, 126, 116);
            drawButtonMatrix(154, 22, 86, 116);
          } else if (panelType === 'center') {
            drawButtonMatrix(14, 22, 76, 116);
            drawTouchDisplay(98, 22, 60, 116);
            drawButtonMatrix(166, 22, 76, 116);
          } else if (panelType === 'left_wing') {
            drawTouchDisplay(20, 20, 138, 120);
            drawButtonMatrix(168, 20, 72, 120);
          } else {
            drawButtonMatrix(16, 20, 72, 120);
            drawTouchDisplay(98, 20, 138, 120);
          }

          const tex = new THREE.CanvasTexture(cc);
          tex.anisotropy = 4;
          return tex;
        }

        const consoleSegments = [
          { x: -0.53, z: 0.24, rotY: 0.82,  w: 0.34, type: 'left_wing' },
          { x: -0.31, z: 0.05, rotY: 0.38,  w: 0.34, type: 'left_mid' },
          { x:  0.00, z: -0.02, rotY: 0.00, w: 0.38, type: 'center' },
          { x:  0.31, z: 0.05, rotY: -0.38, w: 0.34, type: 'right_mid' },
          { x:  0.53, z: 0.24, rotY: -0.82, w: 0.34, type: 'right_wing' }
        ];

        consoleSegments.forEach(seg => {
          const segGrp = new THREE.Group();
          segGrp.position.set(seg.x, 0.08, seg.z);
          segGrp.rotation.y = seg.rotY;

          // Chân bệ bàn điều khiển màu xám đậm
          const baseBox = new THREE.Mesh(new THREE.BoxGeometry(seg.w, 0.13, 0.20), secConsoleWellMat);
          baseBox.position.y = 0.065;

          // Mặt bàn điều khiển vát nghiêng về phía ghế ngồi
          const panelMat = new THREE.MeshBasicMaterial({ map: createConsolePanelTexture(seg.type) });
          const slopedTop = new THREE.Mesh(
            new THREE.BoxGeometry(seg.w + 0.01, 0.04, 0.22),
            [secConsoleBodyMat, secConsoleBodyMat, panelMat, secConsoleBodyMat, secConsoleBodyMat, secConsoleBodyMat]
          );
          slopedTop.position.set(0, 0.15, 0.01);
          slopedTop.rotation.x = 0.42;
          slopedTop.castShadow = true;

          segGrp.add(baseBox, slopedTop);
          bld.add(segGrp);
        });

        // 6. Ghế Xoay Bảo Vệ Bọc Nệm Đỏ Tươi (#c91414) Có Viền Vàng (#f5b800) Trên Đỉnh Lưng Ghế & 2 Tay Vịn Đỏ Ở Trung Tâm Tiền Cảnh (Không lấy nhân vật)
        const chairGroup = new THREE.Group();
        chairGroup.position.set(0, 0.08, 0.26);

        // Trụ chân ghế màu đen
        const chairPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.08, 12), secBlackLineMat);
        chairPedestal.position.y = 0.04;

        // Đệm ngồi màu đỏ đậm
        const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.20), secChairDarkRedMat);
        chairSeat.position.set(0, 0.08, -0.02);

        // Lưng ghế to bản bo tròn đỉnh màu đỏ tươi (#c91414) giống hệt chiếc ghế đỏ ở tiền cảnh ảnh gốc
        const chairBackLower = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.055), secChairRedMat);
        chairBackLower.position.set(0, 0.15, 0.06);
        chairBackLower.castShadow = true;

        const chairBackDome = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.055, 24), secChairRedMat);
        chairBackDome.rotation.x = Math.PI / 2;
        chairBackDome.scale.set(1.0, 0.58, 1.0);
        chairBackDome.position.set(0, 0.22, 0.06);

        // Đường viền chỉ màu Vàng (#f5b800) ôm quanh vòm đỉnh lưng ghế đỏ (chi tiết điểm nhấn trong ảnh gốc)
        const goldArchTrim = new THREE.Mesh(
          new THREE.TorusGeometry(0.122, 0.009, 10, 24, Math.PI),
          secChairGoldTrimMat
        );
        goldArchTrim.scale.set(1.0, 0.58, 1.0);
        goldArchTrim.position.set(0, 0.22, 0.06);

        // Viền đen bao ngoài lưng ghế
        const blackArchOutline = new THREE.Mesh(
          new THREE.TorusGeometry(0.129, 0.007, 10, 24, Math.PI),
          secBlackLineMat
        );
        blackArchOutline.scale.set(1.0, 0.58, 1.0);
        blackArchOutline.position.set(0, 0.22, 0.06);

        // 2 Tay vịn màu đỏ bo tròn hai bên hông ghế
        [-0.145, 0.145].forEach(ax => {
          const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.09, 0.14), secChairRedMat);
          armrest.position.set(ax, 0.11, 0.02);
          const armOutline = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.094, 0.144), secBlackLineMat);
          armOutline.position.set(ax, 0.11, 0.02);
          chairGroup.add(armrest);
        });

        chairGroup.add(chairPedestal, chairSeat, chairBackLower, chairBackDome, goldArchTrim, blackArchOutline);
        bld.add(chairGroup);
      } else if (tile.id === 25) {
        // QUÁN CÀ PHÊ (Quán Cà phê.jpg): Chuẩn bảng màu & chi tiết nội thất Quán Cà Phê VKU (không lấy nhân vật)
        const cfTerracottaLeatherMat = new THREE.MeshStandardMaterial({ color: 0xc8643b, roughness: 0.42 });
        const cfBrownLeatherMat = new THREE.MeshStandardMaterial({ color: 0x9e5b3b, roughness: 0.44 });
        const cfTableBrownMat = new THREE.MeshStandardMaterial({ color: 0x9c5a3c, roughness: 0.4 });
        const cfDarkWoodLegMat = new THREE.MeshStandardMaterial({ color: 0x4a2c1d, roughness: 0.5 });
        const cfOakCounterMat = new THREE.MeshStandardMaterial({ color: 0xc68b59, roughness: 0.42 });
        const cfGreyStoneTopMat = new THREE.MeshStandardMaterial({ color: 0x8e9094, roughness: 0.35 });
        const cfDarkPlinthMat = new THREE.MeshStandardMaterial({ color: 0x2b2623, roughness: 0.5 });
        const cfMetalSilverMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.55, roughness: 0.28 });
        const cfGunmetalMat = new THREE.MeshStandardMaterial({ color: 0x525862, metalness: 0.45, roughness: 0.32 });
        const cfBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.4 });

        // 1. Sàn gạch bông cổ điển (Patterned Encaustic Tile Floor: nền xám kem #e6e2d8 + hoa văn 4 cánh đối xứng #b8b4aa)
        const floorCanvas = document.createElement('canvas');
        floorCanvas.width = 512;
        floorCanvas.height = 384;
        const flCtx = floorCanvas.getContext('2d');
        flCtx.fillStyle = '#e6e2d8';
        flCtx.fillRect(0, 0, 512, 384);

        const tileSize = 48;
        for (let y = 0; y < 384; y += tileSize) {
          for (let x = 0; x < 512; x += tileSize) {
            const cx = x + tileSize / 2;
            const cy = y + tileSize / 2;
            // Viền ô gạch mờ
            flCtx.strokeStyle = '#c5c0b5';
            flCtx.lineWidth = 1.5;
            flCtx.strokeRect(x, y, tileSize, tileSize);

            // Hoa văn 4 cánh (quatrefoil) và vòng cung góc màu xám nhạt (#b8b4aa)
            flCtx.fillStyle = '#cac5ba';
            flCtx.beginPath();
            flCtx.arc(cx, cy, 6, 0, Math.PI * 2);
            flCtx.fill();

            flCtx.strokeStyle = '#b4afa3';
            flCtx.lineWidth = 2;
            [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(ang => {
              flCtx.beginPath();
              flCtx.ellipse(
                cx + Math.cos(ang) * 11,
                cy + Math.sin(ang) * 11,
                7, 4, ang, 0, Math.PI * 2
              );
              flCtx.stroke();
            });
          }
        }

        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(floorCanvas), roughness: 0.36 })
        );
        floorMesh.position.y = 0.04;
        floorMesh.receiveShadow = true;
        bld.add(floorMesh);

        // 2. Tường hậu màu kem ấm (#f4ead8) có 2 chùm sáng đèn hắt hình nón & Len chân tường gỗ sồi (#d6b892)
        const wallCanvas = document.createElement('canvas');
        wallCanvas.width = 512;
        wallCanvas.height = 256;
        const wCtx = wallCanvas.getContext('2d');
        wCtx.fillStyle = '#efe4d2';
        wCtx.fillRect(0, 0, 512, 256);

        // 2 vùng ánh sáng đèn hắt ấm áp trên tường (phía trên sofa cam & phía trên bộ ghế bành giữa)
        [135, 310].forEach(lx => {
          const glow = wCtx.createRadialGradient(lx, 10, 8, lx, 90, 145);
          glow.addColorStop(0, 'rgba(255, 252, 240, 0.95)');
          glow.addColorStop(0.55, 'rgba(250, 240, 220, 0.45)');
          glow.addColorStop(1, 'rgba(239, 228, 210, 0)');
          wCtx.fillStyle = glow;
          wCtx.fillRect(lx - 150, 0, 300, 220);
        });

        // Len chân tường gỗ vàng nhạt chạy ngang đáy tường
        wCtx.fillStyle = '#d6b892';
        wCtx.fillRect(0, 232, 512, 24);
        wCtx.strokeStyle = '#8c6d46';
        wCtx.lineWidth = 3;
        wCtx.beginPath();
        wCtx.moveTo(0, 232); wCtx.lineTo(512, 232);
        wCtx.stroke();

        const backWall = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.86, 0.05),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(wallCanvas), roughness: 0.44 })
        );
        backWall.position.set(0, 0.47, -0.45);
        bld.add(backWall);

        // 3. Tủ mát PEPSI ở góc phải tường hậu (Khung nâu đen, hộp đèn xanh #004b93 + logo tròn đỏ-trắng-xanh + 4 kệ nước ngọt chi tiết)
        const pepsiCanvas = document.createElement('canvas');
        pepsiCanvas.width = 256;
        pepsiCanvas.height = 512;
        const pCtx = pepsiCanvas.getContext('2d');

        // Khung vỏ tủ màu nâu đen đậm
        pCtx.fillStyle = '#231f20';
        pCtx.fillRect(0, 0, 256, 512);

        // Hộp đèn Header màu xanh dương đậm (#004b93)
        pCtx.fillStyle = '#004b93';
        pCtx.fillRect(8, 8, 240, 82);
        pCtx.strokeStyle = '#111317';
        pCtx.lineWidth = 4;
        pCtx.strokeRect(8, 8, 240, 82);

        // Logo tròn Pepsi (Nửa trên Đỏ, lượn sóng Trắng ở giữa, nửa dưới Xanh)
        const logoX = 68, logoY = 49, logoR = 26;
        pCtx.fillStyle = '#ffffff';
        pCtx.beginPath(); pCtx.arc(logoX, logoY, logoR, 0, Math.PI * 2); pCtx.fill();
        pCtx.fillStyle = '#e32934';
        pCtx.beginPath(); pCtx.arc(logoX, logoY, logoR - 2, Math.PI * 0.95, Math.PI * 1.95); pCtx.fill();
        pCtx.fillStyle = '#005cb4';
        pCtx.beginPath(); pCtx.arc(logoX, logoY, logoR - 2, Math.PI * 0.05, Math.PI * 0.88); pCtx.fill();
        // Chữ "pepsi" viết thường màu trắng chuẩn phông chữ
        pCtx.fillStyle = '#ffffff';
        pCtx.font = '800 38px Inter, sans-serif';
        pCtx.textAlign = 'left';
        pCtx.fillText('pepsi', 104, 61);

        // Lòng tủ kính màu xanh băng sáng (#d8f3fa)
        pCtx.fillStyle = '#d8f3fa';
        pCtx.fillRect(16, 96, 224, 344);
        pCtx.strokeStyle = '#111317';
        pCtx.lineWidth = 4;
        pCtx.strokeRect(16, 96, 224, 344);

        // Kệ 1 (y: 104..176): 6 lon nước màu Đỏ (Coca)
        for (let i = 0; i < 6; i++) {
          const cx = 24 + i * 35;
          pCtx.fillStyle = '#e02424';
          pCtx.fillRect(cx, 118, 26, 56);
          pCtx.fillStyle = '#ffffff';
          pCtx.fillRect(cx + 3, 134, 20, 8);
          pCtx.strokeStyle = '#1e293b';
          pCtx.lineWidth = 2;
          pCtx.strokeRect(cx, 118, 26, 56);
        }
        // Kệ 2 (y: 184..258): 6 lon Pepsi màu Xanh dương
        for (let i = 0; i < 6; i++) {
          const cx = 24 + i * 35;
          pCtx.fillStyle = '#1d4ed8';
          pCtx.fillRect(cx, 198, 26, 56);
          pCtx.fillStyle = '#ef4444';
          pCtx.beginPath(); pCtx.arc(cx + 13, 226, 7, 0, Math.PI * 2); pCtx.fill();
          pCtx.strokeRect(cx, 198, 26, 56);
        }
        // Kệ 3 (y: 266..350): Các chai nước giải khát cổ thon (Xanh lá, Vàng, Cam)
        const bottleCols = ['#65a30d', '#eab308', '#f97316', '#84cc16', '#eab308', '#f97316'];
        for (let i = 0; i < 6; i++) {
          const cx = 25 + i * 35;
          pCtx.fillStyle = bottleCols[i];
          pCtx.fillRect(cx + 3, 296, 20, 50);
          pCtx.fillRect(cx + 7, 280, 12, 16);
          pCtx.fillStyle = '#dc2626';
          pCtx.fillRect(cx + 6, 274, 14, 6);
          pCtx.strokeRect(cx + 3, 296, 20, 50);
        }
        // Kệ 4 (y: 358..434): Hàng hộp/lon màu xanh lá đậm & cam dưới cùng
        for (let i = 0; i < 6; i++) {
          const cx = 24 + i * 35;
          pCtx.fillStyle = (i % 2 === 0) ? '#15803d' : '#ea580c';
          pCtx.fillRect(cx, 372, 26, 56);
          pCtx.strokeRect(cx, 372, 26, 56);
        }

        // Các thanh kệ trắng ngang
        pCtx.fillStyle = '#f8fafc';
        [174, 254, 346].forEach(sy => {
          pCtx.fillRect(18, sy, 220, 7);
          pCtx.strokeRect(18, sy, 220, 7);
        });

        // Chân đế lưới tản nhiệt màu xám đậm dưới đáy tủ
        pCtx.fillStyle = '#374151';
        pCtx.fillRect(12, 446, 232, 58);
        pCtx.strokeStyle = '#111317';
        pCtx.strokeRect(12, 446, 232, 58);

        const pepsiTex = new THREE.CanvasTexture(pepsiCanvas);
        pepsiTex.anisotropy = 4;
        const pepsiFridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.64, 0.18),
          [cfDarkPlinthMat, cfDarkPlinthMat, cfDarkPlinthMat, cfDarkPlinthMat, new THREE.MeshBasicMaterial({ map: pepsiTex }), cfDarkPlinthMat]
        );
        pepsiFridge.position.set(0.35, 0.40, -0.34);
        pepsiFridge.castShadow = true;
        bld.add(pepsiFridge);

        // 4. Hai Chậu Cây Xanh Lá Đặt Trong Chậu Đất Nung Trên Kệ Gỗ 4 Chân (Góc trái & Giữa-trái sát tường hậu)
        const potClayMat = new THREE.MeshStandardMaterial({ color: 0xa65e38, roughness: 0.48 });
        const leafMidMat = new THREE.MeshStandardMaterial({ color: 0x4d8c3a, roughness: 0.45 });
        const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x68ab4f, roughness: 0.42 });

        function addPottedCafePlant(px, pz) {
          const pGrp = new THREE.Group();
          pGrp.position.set(px, 0.08, pz);
          // 4 chân kệ gỗ nâu đậm
          [[-0.038, -0.038], [0.038, -0.038], [-0.038, 0.038], [0.038, 0.038]].forEach(([lx, lz]) => {
            const standLeg = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.11, 0.014), cfDarkWoodLegMat);
            standLeg.position.set(lx, 0.055, lz);
            pGrp.add(standLeg);
          });
          // Chậu đất nung màu nâu cam
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.11, 14), potClayMat);
          pot.position.y = 0.085;
          const potRim = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.02, 14), potClayMat);
          potRim.position.y = 0.14;
          pGrp.add(pot, potRim);

          // Tán lá xanh xòe tự nhiên
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            const leaf = new THREE.Mesh(
              new THREE.SphereGeometry(0.048, 10, 10),
              i % 2 === 0 ? leafLightMat : leafMidMat
            );
            leaf.scale.set(0.65, 1.45, 0.35);
            leaf.position.set(Math.cos(a) * 0.035, 0.21 + (i % 2) * 0.02, Math.sin(a) * 0.035);
            leaf.rotation.y = -a;
            leaf.rotation.z = 0.42;
            pGrp.add(leaf);
          }
          bld.add(pGrp);
        }

        addPottedCafePlant(-0.66, -0.33);
        addPottedCafePlant(-0.21, -0.33);

        // 5. Cụm Sofa Đôi Da Cam Đất (#c8643b) Bên Trái + Bàn Trà Tròn Gỗ Nâu
        const sofaGroup = new THREE.Group();
        sofaGroup.position.set(-0.44, 0.08, -0.31);

        // Đệm ngồi đôi & Lưng tựa đôi bo tròn màu cam đất
        const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.16), cfTerracottaLeatherMat);
        sofaBase.position.y = 0.06;
        [-0.08, 0.08].forEach(sx => {
          const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.16, 0.06), cfTerracottaLeatherMat);
          backCushion.position.set(sx, 0.16, -0.05);
          const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.045, 0.13), cfTerracottaLeatherMat);
          seatCushion.position.set(sx, 0.10, 0.01);
          sofaGroup.add(backCushion, seatCushion);
        });
        // 2 Tay vịn hơi loe nhẹ hai bên
        [-0.175, 0.175].forEach((ax, idx) => {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.16), cfTerracottaLeatherMat);
          arm.position.set(ax, 0.10, 0);
          arm.rotation.z = idx === 0 ? 0.12 : -0.12;
          sofaGroup.add(arm);
        });
        sofaGroup.add(sofaBase);
        bld.add(sofaGroup);

        // Bàn trà tròn gỗ nâu đặt trước sofa cam đất
        function addRoundCoffeeTable(tx, tz) {
          const tbl = new THREE.Group();
          tbl.position.set(tx, 0.08, tz);
          const top = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.025, 24), cfTableBrownMat);
          top.position.y = 0.11;
          top.castShadow = true;
          [[-0.08, -0.06], [0.08, -0.06], [-0.08, 0.06], [0.08, 0.06]].forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.009, 0.10, 8), cfTableBrownMat);
            leg.position.set(lx, 0.05, lz);
            leg.rotation.z = lx > 0 ? 0.12 : -0.12;
            tbl.add(leg);
          });
          tbl.add(top);
          bld.add(tbl);
        }
        addRoundCoffeeTable(-0.44, -0.13);

        // 6. Cụm 2 Ghế Bành Đơn Da Nâu Ấm (#9e5b3b) Xoay Chéo Đối Diện Nhau Ở Trung Cảnh + Bàn Trà Tròn Ở Giữa
        function addBrownArmchair(ax, az, rotY) {
          const chair = new THREE.Group();
          chair.position.set(ax, 0.08, az);
          chair.rotation.y = rotY;
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.14), cfBrownLeatherMat);
          seat.position.y = 0.055;
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.15, 0.05), cfBrownLeatherMat);
          back.position.set(0, 0.14, -0.045);
          back.rotation.x = -0.18;
          [-0.075, 0.075].forEach(sx => {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.14), cfBrownLeatherMat);
            arm.position.set(sx, 0.085, 0);
            chair.add(arm);
          });
          chair.add(seat, back);
          bld.add(chair);
        }
        addBrownArmchair(-0.06, -0.26, 0.48);
        addBrownArmchair(0.16, -0.26, -0.48);
        addRoundCoffeeTable(0.05, -0.15);

        // 7. Quầy Barista Pha Chế Bằng Gỗ Sồi Sọc Đứng Bên Phải + Mặt Đá Xám + Tủ Kính Bánh Ngọt + Ấm Nước, Bình Moka Pot & 3 Túi Cà Phê Kraft
        const counterGroup = new THREE.Group();
        counterGroup.position.set(0.56, 0.08, 0.08);

        // Texture gỗ sọc đứng cho thân quầy bar
        const woodSlatCanvas = document.createElement('canvas');
        woodSlatCanvas.width = 256;
        woodSlatCanvas.height = 128;
        const wsCtx = woodSlatCanvas.getContext('2d');
        wsCtx.fillStyle = '#c68b59';
        wsCtx.fillRect(0, 0, 256, 128);
        wsCtx.strokeStyle = '#8c5830';
        wsCtx.lineWidth = 2;
        for (let x = 8; x < 256; x += 12) {
          wsCtx.beginPath(); wsCtx.moveTo(x, 0); wsCtx.lineTo(x, 128); wsCtx.stroke();
        }
        const woodSlatMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(woodSlatCanvas), roughness: 0.42 });

        // Đế chân quầy màu nâu đen
        const counterPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.68), cfDarkPlinthMat);
        counterPlinth.position.set(0, 0.015, 0);

        // Thân quầy gỗ sồi sọc đứng
        const counterBody = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.22, 0.66), woodSlatMat);
        counterBody.position.set(0, 0.14, 0);
        counterBody.castShadow = true;

        // Mặt bàn quầy bằng đá xám (#8e9094) + Bệ kệ cao hơn ở mép trong
        const counterSlab = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.032, 0.68), cfGreyStoneTopMat);
        counterSlab.position.set(0, 0.265, 0);
        const raisedTierWood = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.44), cfOakCounterMat);
        raisedTierWood.position.set(0.06, 0.295, 0.10);
        const raisedTierTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.45), cfGreyStoneTopMat);
        raisedTierTop.position.set(0.06, 0.332, 0.10);
        counterGroup.add(counterPlinth, counterBody, counterSlab, raisedTierWood, raisedTierTop);

        // Tủ kính trưng bày bánh ngọt ở đầu trên của quầy (z = -0.22)
        const pastryGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.16, 0.20),
          new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, roughness: 0.15 })
        );
        pastryGlass.position.set(0, 0.36, -0.22);
        const pastryFrame = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.242, 0.162, 0.202)),
          new THREE.LineBasicMaterial({ color: 0x1e293b })
        );
        pastryFrame.position.copy(pastryGlass.position);
        const innerShelf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.01, 0.18), cfOakCounterMat);
        innerShelf.position.set(0, 0.35, -0.22);
        counterGroup.add(pastryGlass, pastryFrame, innerShelf);

        // Ấm đun nước cổ ngỗng màu xám bạc đặt trên bệ quầy
        const kettleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.075, 14), cfGunmetalMat);
        kettleBody.position.set(0.05, 0.38, -0.06);
        const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.015, 12), cfBlackMat);
        kettleLid.position.set(0.05, 0.422, -0.06);
        counterGroup.add(kettleBody, kettleLid);

        // Bình pha cà phê Moka Pot 8 cạnh màu xám kim loại (biểu tượng nổi bật trên quầy trong ảnh gốc)
        const mokaBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.065, 8), cfGunmetalMat);
        mokaBottom.position.set(0.06, 0.375, 0.05);
        const mokaTop = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.024, 0.075, 8), cfGunmetalMat);
        mokaTop.position.set(0.06, 0.445, 0.05);
        const mokaLid = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.025, 8), cfGunmetalMat);
        mokaLid.position.set(0.06, 0.495, 0.05);
        const mokaKnob = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), cfBlackMat);
        mokaKnob.position.set(0.06, 0.51, 0.05);
        counterGroup.add(mokaBottom, mokaTop, mokaLid, mokaKnob);

        // 3 Túi cà phê giấy Kraft màu nâu vàng có nhãn đen đặt trên khay ở đầu dưới quầy bar
        const bagKraftMat = new THREE.MeshStandardMaterial({ color: 0xc89d66, roughness: 0.48 });
        [0.15, 0.21, 0.27].forEach(bz => {
          const bag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.095, 0.048), bagKraftMat);
          bag.position.set(0.06, 0.39, bz);
          bag.rotation.y = -0.15;
          const label = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.036), cfBlackMat);
          label.position.set(0.06, 0.38, bz);
          label.rotation.y = -0.15;
          counterGroup.add(bag, label);
        });

        bld.add(counterGroup);

        // 3 Đèn rọi ray (Track Spotlights) màu xám bạc treo phía trên khu vực quầy pha chế
        [0.32, 0.46, 0.60].forEach(lx => {
          const spotLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.055, 12), cfMetalSilverMat);
          spotLamp.position.set(lx, 0.86, -0.18);
          spotLamp.rotation.z = 0.28;
          bld.add(spotLamp);
        });

        // 8. Bàn Học Gỗ Vuông Chân Trụ Đen Ở Tiền Cảnh Bên Trái + 2 Ghế Gỗ Nâu + Chiếc Laptop Đen Đang Mở (Không lấy nhân vật)
        const studyGroup = new THREE.Group();
        studyGroup.position.set(-0.43, 0.08, 0.22);

        const studyTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.024, 0.16), cfTableBrownMat);
        studyTop.position.y = 0.135;
        studyTop.castShadow = true;
        const studyPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 10), cfBlackMat);
        studyPedestal.position.y = 0.065;
        const studyFoot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.09), cfBlackMat);
        studyFoot.position.y = 0.008;
        studyGroup.add(studyTop, studyPedestal, studyFoot);

        // Chiếc Laptop màu đen xám đặt trên mặt bàn gỗ bên trái
        const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.008, 0.065), cfBlackMat);
        lapBase.position.set(0.04, 0.151, 0.01);
        lapBase.rotation.y = -0.25;
        const lapScreen = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.062, 0.008), cfBlackMat);
        lapScreen.position.set(0.045, 0.182, -0.018);
        lapScreen.rotation.y = -0.25;
        lapScreen.rotation.x = -0.22;
        studyGroup.add(lapBase, lapScreen);

        // 2 Ghế gỗ tựa lưng cong đặt hai bên bàn học (không vẽ nhân vật)
        [-0.14, 0.14].forEach((cx, idx) => {
          const wChair = new THREE.Group();
          wChair.position.set(cx, 0, -0.02);
          wChair.rotation.y = idx === 0 ? 0.35 : -0.35;
          const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.11), cfDarkWoodLegMat);
          cSeat.position.y = 0.085;
          const cBack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.055, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7), cfTableBrownMat);
          cBack.position.set(0, 0.15, 0);
          [[-0.045, -0.045], [0.045, -0.045], [-0.045, 0.045], [0.045, 0.045]].forEach(([lx, lz]) => {
            const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.085, 8), cfDarkWoodLegMat);
            cLeg.position.set(lx, 0.042, lz);
            wChair.add(cLeg);
          });
          wChair.add(cSeat, cBack);
          studyGroup.add(wChair);
        });
        bld.add(studyGroup);

        // 9. Bàn Xếp Đen Chân Chữ X Ở Tiền Cảnh Giữa-Phải + 2 Ly Cà Phê Sữa Đá + 2 Ghế Xếp Khung Inox Bạc (Không lấy nhân vật)
        const campGroup = new THREE.Group();
        campGroup.position.set(0.08, 0.08, 0.24);

        // Mặt bàn xếp màu đen có gờ viền
        const campTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.14), cfBlackMat);
        campTop.position.y = 0.115;
        campTop.castShadow = true;
        // Chân bàn chữ X đôi màu đen
        [-0.045, 0.045].forEach(lz => {
          const xLeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.012), cfBlackMat);
          xLeg1.position.set(0, 0.058, lz);
          xLeg1.rotation.z = 0.58;
          const xLeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.012), cfBlackMat);
          xLeg2.position.set(0, 0.058, lz);
          xLeg2.rotation.z = -0.58;
          campGroup.add(xLeg1, xLeg2);
        });

        // 2 Ly thủy tinh cà phê sữa đá đặt cân đối trên bàn xếp đen
        const coffeeBrownMat = new THREE.MeshStandardMaterial({ color: 0x6f472b, roughness: 0.28 });
        const glassRimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85, roughness: 0.15 });
        [-0.042, 0.042].forEach(gx => {
          const cupCoffee = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.017, 0.052, 14), coffeeBrownMat);
          cupCoffee.position.set(gx, 0.151, 0);
          const cupRim = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.022, 0.014, 14), glassRimMat);
          cupRim.position.set(gx, 0.182, 0);
          campGroup.add(cupCoffee, cupRim);
        });

        // 2 Ghế xếp khung ống Inox bạc đặt hai bên bàn xếp đen (không lấy 2 nhân vật ngồi trên ghế)
        [-0.17, 0.17].forEach(cx => {
          const foldChair = new THREE.Group();
          foldChair.position.set(cx, 0, -0.01);
          const fSeat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.10), cfBlackMat);
          fSeat.position.y = 0.075;
          const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.018), cfBlackMat);
          fBack.position.set(0, 0.135, -0.045);
          // Khung ống inox bạc hai bên ghế xếp
          [-0.058, 0.058].forEach(fx => {
            const frameFront = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 8), cfMetalSilverMat);
            frameFront.position.set(fx, 0.06, 0.04);
            const frameBack = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.19, 8), cfMetalSilverMat);
            frameBack.position.set(fx, 0.095, -0.045);
            const frameBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.10, 8), cfMetalSilverMat);
            frameBottom.rotation.x = Math.PI / 2;
            frameBottom.position.set(fx, 0.01, 0);
            foldChair.add(frameFront, frameBack, frameBottom);
          });
          foldChair.add(fSeat, fBack);
          campGroup.add(foldChair);
        });

        bld.add(campGroup);
      } else if (tile.id === 29) {
        // SÂN BÓNG CHUYỀN (Sân bóng chuyền.jpg): Green court with crisp white lines & high black-post volleyball net
        const c = document.createElement('canvas');
        c.width = 256; c.height = 160;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#4d7c0f';
        ctx.fillRect(0, 0, 256, 160);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.strokeRect(14, 14, 228, 132);
        ctx.beginPath();
        ctx.moveTo(128, 14); ctx.lineTo(128, 146);
        ctx.moveTo(86, 14); ctx.lineTo(86, 146);
        ctx.moveTo(170, 14); ctx.lineTo(170, 146);
        ctx.stroke();
        const vTex = new THREE.CanvasTexture(c);

        const courtMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.42, 0.10, 0.92),
          new THREE.MeshStandardMaterial({ map: vTex, roughness: 0.45 })
        );
        courtMesh.position.y = 0.05;
        bld.add(courtMesh);

        // 2 Black Net Posts + Raised Volleyball Net with white top tape
        const postMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
        [-0.42, 0.42].forEach(pz => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 12), postMat);
          post.position.set(0, 0.36, pz);
          bld.add(post);
        });
        const netMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.28, 0.84),
          new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.78 })
        );
        netMesh.position.set(0, 0.52, 0);
        const topTape = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.84), whiteMat);
        topTape.position.set(0, 0.66, 0);
        bld.add(netMesh, topTape);
      } else if (tile.id === 31) {
        // PHÒNG LAB VI MẠCH / LAB CE (Phòng Lab CE.jpg): Chuẩn bảng màu & chi tiết thiết bị phòng Lab (không lấy nhân vật)
        const cePoleWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.25, roughness: 0.32 });
        const cePoleBandMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.4, roughness: 0.35 });
        const ceDarkHousingMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.4 });
        const ceMidGreyMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.42 });
        const ceYellowColMat = new THREE.MeshStandardMaterial({ color: 0xffdd00, roughness: 0.35 });
        const ceBlueColMat = new THREE.MeshStandardMaterial({ color: 0x0052cc, roughness: 0.38 });
        const ceOliveBaseMat = new THREE.MeshStandardMaterial({ color: 0x827839, roughness: 0.5 });

        // 1. Sàn phòng Lab gạch xám xanh lạnh (#b5c1c9) + Sa bàn làn đường ở giữa với 5 vạch kẻ qua đường trắng & vạch đứt đoạn
        const floorCanvas = document.createElement('canvas');
        floorCanvas.width = 512;
        floorCanvas.height = 384;
        const flCtx = floorCanvas.getContext('2d');
        flCtx.fillStyle = '#b5c1c9';
        flCtx.fillRect(0, 0, 512, 384);

        // Lưới gạch lát sàn hai bên
        flCtx.strokeStyle = '#64748b';
        flCtx.lineWidth = 2;
        for (let x = 0; x <= 512; x += 56) {
          flCtx.beginPath(); flCtx.moveTo(x, 0); flCtx.lineTo(x, 384); flCtx.stroke();
        }
        for (let y = 0; y <= 384; y += 48) {
          flCtx.beginPath(); flCtx.moveTo(0, y); flCtx.lineTo(512, y); flCtx.stroke();
        }

        // Làn đường mô phỏng giao thông thông minh ở chính giữa sàn
        flCtx.fillStyle = '#bac6ce';
        flCtx.beginPath();
        flCtx.moveTo(190, 20);
        flCtx.lineTo(322, 20);
        flCtx.lineTo(396, 384);
        flCtx.lineTo(116, 384);
        flCtx.closePath();
        flCtx.fill();

        // 2 dải vạch giới hạn làn đường màu trắng viền đen hai bên
        flCtx.fillStyle = '#f8fafc';
        flCtx.strokeStyle = '#111827';
        flCtx.lineWidth = 3;
        // Vạch biên trái
        flCtx.beginPath();
        flCtx.moveTo(182, 20); flCtx.lineTo(196, 20); flCtx.lineTo(124, 384); flCtx.lineTo(104, 384);
        flCtx.closePath(); flCtx.fill(); flCtx.stroke();
        // Vạch biên phải
        flCtx.beginPath();
        flCtx.moveTo(316, 20); flCtx.lineTo(330, 20); flCtx.lineTo(408, 384); flCtx.lineTo(388, 384);
        flCtx.closePath(); flCtx.fill(); flCtx.stroke();

        // Vạch tim đường đứt đoạn ở giữa
        [[250, 175, 12, 26], [249, 225, 14, 34]].forEach(([dx, dy, dw, dh]) => {
          flCtx.fillStyle = '#f8fafc';
          flCtx.fillRect(dx, dy, dw, dh);
          flCtx.strokeRect(dx, dy, dw, dh);
        });

        // 5 vạch đi bộ qua đường (Zebra Crosswalk) ở tiền cảnh
        [-108, -54, 0, 54, 108].forEach(offset => {
          flCtx.fillStyle = '#f8fafc';
          flCtx.beginPath();
          flCtx.moveTo(244 + offset * 0.86, 292);
          flCtx.lineTo(268 + offset * 0.86, 292);
          flCtx.lineTo(272 + offset * 1.02, 376);
          flCtx.lineTo(240 + offset * 1.02, 376);
          flCtx.closePath();
          flCtx.fill();
          flCtx.stroke();
        });

        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(floorCanvas), roughness: 0.42 })
        );
        floorMesh.position.y = 0.04;
        floorMesh.receiveShadow = true;
        bld.add(floorMesh);

        // 2. Tường hậu & Tường bên phải (4 dải trụ đỏ #d92323, cửa sổ xanh mint #c8e8d8, 6 mạch vi mạch xanh lá #4caf50 & màn hình giám sát)
        const backWallCanvas = document.createElement('canvas');
        backWallCanvas.width = 512;
        backWallCanvas.height = 256;
        const bwCtx = backWallCanvas.getContext('2d');
        bwCtx.fillStyle = '#f5f6f0';
        bwCtx.fillRect(0, 0, 512, 256);

        // Chân tường màu nâu vàng nhạt
        bwCtx.fillStyle = '#b5ab7c';
        bwCtx.fillRect(0, 238, 512, 18);
        bwCtx.strokeStyle = '#1e293b';
        bwCtx.lineWidth = 3;
        bwCtx.strokeRect(0, 238, 512, 18);

        // 4 dải cột tường màu đỏ tươi (#d92323) chia khoang tường hậu
        [0, 174, 326, 464].forEach(rx => {
          bwCtx.fillStyle = '#d92323';
          bwCtx.fillRect(rx, 0, 20, 238);
          bwCtx.strokeRect(rx, 0, 20, 238);
        });

        // Cửa ra vào & các khung cửa sổ kính màu xanh bạc hà nhạt (#c8e8d8)
        [[28, 36, 48, 202], [102, 32, 64, 134], [352, 32, 48, 134], [408, 32, 48, 134]].forEach(([wx, wy, ww, wh]) => {
          bwCtx.fillStyle = '#ffffff';
          bwCtx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
          bwCtx.strokeRect(wx - 4, wy - 4, ww + 8, wh + 8);
          bwCtx.fillStyle = '#c8e8d8';
          bwCtx.fillRect(wx, wy, ww, wh);
          bwCtx.strokeRect(wx, wy, ww, wh);
          bwCtx.beginPath();
          bwCtx.moveTo(wx, wy + 34); bwCtx.lineTo(wx + ww, wy + 34);
          bwCtx.stroke();
        });

        // Bảng trưng bày 6 bo mạch vi mạch màu xanh lá (#4caf50) xếp 2 hàng x 3 cột ở giữa tường hậu
        bwCtx.fillStyle = '#e2f2ea';
        bwCtx.fillRect(272, 26, 50, 138);
        bwCtx.strokeRect(272, 26, 50, 138);
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 3; c++) {
            const px = 276 + c * 15;
            const py = 74 + r * 34;
            bwCtx.fillStyle = '#4caf50';
            bwCtx.fillRect(px, py, 11, 24);
            bwCtx.strokeRect(px, py, 11, 24);
          }
        }

        // Màn hình Dashboard kỹ thuật màu xanh đen gắn trên tường hậu (giữa cột đỏ 2 và 3)
        bwCtx.fillStyle = '#16324f';
        bwCtx.fillRect(310, 88, 54, 42);
        bwCtx.strokeStyle = '#0f172a';
        bwCtx.lineWidth = 3;
        bwCtx.strokeRect(310, 88, 54, 42);
        bwCtx.fillStyle = '#4ade80';
        bwCtx.fillRect(338, 104, 20, 8);
        bwCtx.fillStyle = '#38bdf8';
        bwCtx.fillRect(315, 96, 18, 4);
        bwCtx.fillRect(315, 106, 18, 4);

        const backWallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.48, 0.72, 0.05),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(backWallCanvas), roughness: 0.42 })
        );
        backWallMesh.position.set(0, 0.44, -0.44);
        bld.add(backWallMesh);

        // Vách kính xanh bạc hà (#bce3d0) bên tường phải
        const rightGlassCanvas = document.createElement('canvas');
        rightGlassCanvas.width = 256;
        rightGlassCanvas.height = 256;
        const rgCtx = rightGlassCanvas.getContext('2d');
        rgCtx.fillStyle = '#bce3d0';
        rgCtx.fillRect(0, 0, 256, 256);
        rgCtx.strokeStyle = '#ffffff';
        rgCtx.lineWidth = 10;
        rgCtx.strokeRect(5, 5, 246, 246);
        rgCtx.beginPath();
        rgCtx.moveTo(128, 0); rgCtx.lineTo(128, 256);
        rgCtx.moveTo(0, 72); rgCtx.lineTo(256, 72);
        rgCtx.stroke();
        rgCtx.strokeStyle = '#1e293b';
        rgCtx.lineWidth = 3;
        rgCtx.strokeRect(2, 2, 252, 252);
        const rightWallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.72, 0.88),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(rightGlassCanvas), roughness: 0.38 })
        );
        rightWallMesh.position.set(0.72, 0.44, 0.0);
        bld.add(rightWallMesh);

        // 3. Dãy bàn thực hành thí nghiệm vi mạch + 3 bộ máy tính để bàn (Màn hình + Thùng PC đen xám) sát tường hậu
        [0.08, 0.34, 0.56].forEach(dx => {
          const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.14), cePoleWhiteMat);
          deskTop.position.set(dx, 0.23, -0.34);
          const mon = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.085, 0.02), ceMidGreyMat);
          mon.position.set(dx - 0.03, 0.29, -0.35);
          const cpu = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.08), ceDarkHousingMat);
          cpu.position.set(dx + 0.06, 0.285, -0.34);
          bld.add(deskTop, mon, cpu);
        });

        // 4. Hai Trụ Cột Vuông Đặc Trưng: Cột Vàng Tươi (#ffdd00) bên trái & Cột Xanh Dương Đậm (#0052cc) bên phải
        const yellowPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.11), ceYellowColMat);
        yellowPillar.position.set(-0.37, 0.49, -0.10);
        yellowPillar.castShadow = true;
        const yellowPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.05, 0.125), ceOliveBaseMat);
        yellowPedestal.position.set(-0.37, 0.10, -0.10);

        const bluePillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.11), ceBlueColMat);
        bluePillar.position.set(0.37, 0.49, -0.10);
        bluePillar.castShadow = true;
        const bluePedestal = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.05, 0.125), ceOliveBaseMat);
        bluePedestal.position.set(0.37, 0.10, -0.10);
        bld.add(yellowPillar, yellowPedestal, bluePillar, bluePedestal);

        // 5. Hệ 4 Trụ Cột Đèn Giao Thông Thông Minh Trắng Bạc (2 trụ tiền cảnh + 2 trụ trung cảnh) kèm tay cần ngang, hộp đèn phụ & Camera AI trắng trên đỉnh
        function createTrafficPoleUnit(px, pz, height, armDirX, armDirZ, hasTopCam = true) {
          const pGrp = new THREE.Group();
          pGrp.position.set(px, 0.08, pz);

          // Đế mặt bích kim loại có gân tăng cứng
          const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.09), cePoleBandMat);
          basePlate.position.y = 0.012;
          // Thân trụ tròn trắng xám
          const poleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, height, 16), cePoleWhiteMat);
          poleShaft.position.y = height / 2;
          poleShaft.castShadow = true;
          pGrp.add(basePlate, poleShaft);

          // Các đai cổ dê kim loại ôm quanh trụ
          [0.36, 0.58, height - 0.08].forEach(by => {
            if (by < height) {
              const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 16), cePoleBandMat);
              collar.position.y = by;
              pGrp.add(collar);
            }
          });

          // Hộp điều khiển / đèn tín hiệu phụ màu xám đen gắn dọc thân trụ
          const sideBox = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.20, 0.09), ceMidGreyMat);
          sideBox.position.set(armDirX * -0.04, height * 0.56, 0);
          pGrp.add(sideBox);

          // Tay vươn ngang đỡ cảm biến / đèn làn đường
          const armLen = 0.28;
          const armPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, armLen, 12), cePoleWhiteMat);
          armPipe.rotation.z = Math.PI / 2;
          armPipe.rotation.y = armDirZ * 0.35;
          armPipe.position.set(armDirX * (armLen / 2), height * 0.78, armDirZ * -0.05);

          const sensorPod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.065), ceMidGreyMat);
          sensorPod.position.set(armDirX * (armLen * 0.62), height * 0.74, armDirZ * -0.05);
          sensorPod.rotation.y = armDirZ * 0.35;
          pGrp.add(armPipe, sensorPod);

          // Camera AI trắng (CCTV) gắn trên cần cong ở đỉnh trụ
          if (hasTopCam) {
            const camNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 10), cePoleWhiteMat);
            camNeck.position.set(armDirX * -0.05, height + 0.05, 0.02);
            camNeck.rotation.z = armDirX * 0.45;
            const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.075), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
            camBody.position.set(armDirX * -0.09, height + 0.11, 0.03);
            camBody.rotation.y = armDirX * 0.3;
            const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 12), ceDarkHousingMat);
            camLens.rotation.x = Math.PI / 2;
            camLens.position.set(armDirX * -0.09, height + 0.105, 0.07);
            pGrp.add(camNeck, camBody, camLens);
          }

          bld.add(pGrp);
        }

        // 2 trụ chính cao ở tiền cảnh trái & phải + 2 trụ trung cảnh phía sau
        createTrafficPoleUnit(-0.54, 0.24, 0.82, 1, 1, true);
        createTrafficPoleUnit(0.54, 0.24, 0.82, -1, 1, true);
        createTrafficPoleUnit(-0.25, -0.02, 0.68, 1, 0, true);
        createTrafficPoleUnit(0.25, -0.02, 0.68, -1, 0, false);

        // 6. Cụm Đèn Giao Thông Trung Tâm Trên Cao: Bảng LED Đếm Ngược "397" + Hộp Đèn 3 Mắt (Đỏ - Cam Vàng - Xanh Lá)
        const mainSignalY = 0.81;
        const mainSignalZ = 0.22;

        // Thanh ngang kết nối từ trụ phải sang cụm đèn chính và sang hộp LED 397
        const supportBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 12), cePoleWhiteMat);
        supportBeam.rotation.z = Math.PI / 2;
        supportBeam.position.set(0.18, mainSignalY, mainSignalZ);
        bld.add(supportBeam);

        // Bảng LED Đếm Ngược "397" (Khung vuông bo góc viền xám trắng, nền đen xám, chữ số LED 7-đoạn màu đỏ tươi "397")
        const timerCanvas = document.createElement('canvas');
        timerCanvas.width = 256;
        timerCanvas.height = 256;
        const tmCtx = timerCanvas.getContext('2d');
        tmCtx.fillStyle = '#94a3b8';
        tmCtx.fillRect(0, 0, 256, 256);
        tmCtx.strokeStyle = '#0f172a';
        tmCtx.lineWidth = 10;
        tmCtx.strokeRect(5, 5, 246, 246);
        // Lòng màn hình LED màu đen xám
        tmCtx.fillStyle = '#26292e';
        tmCtx.beginPath();
        tmCtx.roundRect(20, 20, 216, 216, 28);
        tmCtx.fill();
        tmCtx.strokeStyle = '#0f172a';
        tmCtx.lineWidth = 6;
        tmCtx.stroke();

        // Vẽ chuẩn số "397" kiểu LED 7-đoạn màu đỏ tươi (#e02424) như ảnh gốc
        tmCtx.fillStyle = '#e62e2d';
        function draw7SegDigit(x, y, w, h, t, segs) {
          // segs: [top, topR, botR, bot, botL, topL, mid]
          const half = h / 2;
          if (segs[0]) tmCtx.fillRect(x + t, y, w - 2 * t, t); // top
          if (segs[1]) tmCtx.fillRect(x + w - t, y + t, t, half - 1.5 * t); // topR
          if (segs[2]) tmCtx.fillRect(x + w - t, y + half + 0.5 * t, t, half - 1.5 * t); // botR
          if (segs[3]) tmCtx.fillRect(x + t, y + h - t, w - 2 * t, t); // bot
          if (segs[4]) tmCtx.fillRect(x, y + half + 0.5 * t, t, half - 1.5 * t); // botL
          if (segs[5]) tmCtx.fillRect(x, y + t, t, half - 1.5 * t); // topL
          if (segs[6]) tmCtx.fillRect(x + t, y + half - t / 2, w - 2 * t, t); // mid
        }
        // Số 3, 9, 7
        draw7SegDigit(36, 78, 46, 100, 11, [1, 1, 1, 1, 0, 0, 1]);
        draw7SegDigit(104, 78, 46, 100, 11, [1, 1, 1, 1, 0, 1, 1]);
        draw7SegDigit(172, 78, 46, 100, 11, [1, 1, 1, 0, 0, 0, 0]);

        const timerFrontMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(timerCanvas) });
        const timerBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.23, 0.23, 0.08),
          [ceDarkHousingMat, ceDarkHousingMat, ceDarkHousingMat, ceDarkHousingMat, timerFrontMat, ceDarkHousingMat]
        );
        timerBox.position.set(-0.20, mainSignalY, mainSignalZ);
        bld.add(timerBox);

        // Hộp Đèn Giao Thông 3 Mắt Nằm Ngang (Đỏ #d93831 - Cam Vàng #f7a83b - Xanh Lá #56a842)
        const lightCanvas = document.createElement('canvas');
        lightCanvas.width = 512;
        lightCanvas.height = 224;
        const lgCtx = lightCanvas.getContext('2d');
        lgCtx.fillStyle = '#cbd5e1';
        lgCtx.fillRect(0, 0, 512, 224);
        lgCtx.strokeStyle = '#0f172a';
        lgCtx.lineWidth = 10;
        lgCtx.strokeRect(5, 5, 502, 214);

        // Thân hộp đèn đen xám
        lgCtx.fillStyle = '#26292e';
        lgCtx.beginPath();
        lgCtx.roundRect(18, 18, 476, 188, 32);
        lgCtx.fill();
        lgCtx.strokeStyle = '#0f172a';
        lgCtx.lineWidth = 6;
        lgCtx.stroke();

        // Vẽ 3 mắt đèn tròn có vành mí che nắng đen & vệt sáng phản quang chuẩn theo ảnh
        const lamps = [
          { cx: 106, base: '#d93831', glow: '#f26d68' },
          { cx: 256, base: '#f7a83b', glow: '#ffd080' },
          { cx: 406, base: '#56a842', glow: '#82d16f' }
        ];
        lamps.forEach(L => {
          // Vành đen bao quanh bóng đèn
          lgCtx.fillStyle = '#111317';
          lgCtx.beginPath();
          lgCtx.arc(L.cx, 112, 64, 0, Math.PI * 2);
          lgCtx.fill();
          // Bóng đèn chính
          lgCtx.fillStyle = L.base;
          lgCtx.beginPath();
          lgCtx.arc(L.cx, 116, 54, 0, Math.PI * 2);
          lgCtx.fill();
          // Chấm phản quang bên phải mỗi bóng đèn
          lgCtx.fillStyle = L.glow;
          lgCtx.beginPath();
          lgCtx.ellipse(L.cx + 30, 118, 10, 22, 0.15, 0, Math.PI * 2);
          lgCtx.fill();
        });

        const lightFrontMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lightCanvas) });
        const lightHousing = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.22, 0.10),
          [ceDarkHousingMat, ceDarkHousingMat, ceDarkHousingMat, ceDarkHousingMat, lightFrontMat, ceDarkHousingMat]
        );
        lightHousing.position.set(0.18, mainSignalY, mainSignalZ);
        bld.add(lightHousing);

        // Ba vành mí che nắng 3D nhô ra phía trước 3 mắt đèn Đỏ - Vàng - Xanh
        [0.02, 0.18, 0.34].forEach((lx, idx) => {
          const visor = new THREE.Mesh(
            new THREE.CylinderGeometry(0.058, 0.058, 0.04, 20, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
            ceDarkHousingMat
          );
          visor.rotation.x = Math.PI / 2;
          visor.rotation.z = Math.PI;
          visor.position.set(lx, mainSignalY + 0.01, mainSignalZ + 0.06);
          bld.add(visor);
        });

        // 7. Hai chậu cây cảnh thân trắng cao ở trung cảnh & Hai cụm lá xanh ở hai góc tiền cảnh
        const potWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38 });
        const leafBrightMat = new THREE.MeshStandardMaterial({ color: 0x56a832, roughness: 0.48 });
        const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b7a20, roughness: 0.52 });

        [-0.31, 0.31].forEach(px => {
          const tallPot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.14, 14), potWhiteMat);
          tallPot.position.set(px, 0.15, -0.02);
          const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), leafBrightMat);
          leaf1.scale.set(0.9, 1.35, 0.9);
          leaf1.position.set(px, 0.26, -0.02);
          const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), leafDarkMat);
          leaf2.position.set(px + 0.03, 0.23, 0.01);
          bld.add(tallPot, leaf1, leaf2);
        });

        // Cụm lá xanh ở 2 góc tiền cảnh trái và phải
        [-0.64, 0.64].forEach(cx => {
          const cornerBush1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), leafBrightMat);
          cornerBush1.scale.set(1.1, 0.85, 0.9);
          cornerBush1.position.set(cx, 0.13, 0.38);
          const cornerBush2 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), leafDarkMat);
          cornerBush2.position.set(cx * 0.86, 0.11, 0.41);
          bld.add(cornerBush1, cornerBush2);
        });
      } else if (tile.id === 32) {
        // KÝ TÚC XÁ (Ký túc xá.jpg): Chuẩn bảng màu, nhịp mặt đứng 4 tầng (ban công xám - gạch đỏ - tường trắng), 4 đèn cầu (Đỏ-Vàng-Tím-Xanh) & bảng đá VKU
        const ktxOchreBeamMat = new THREE.MeshStandardMaterial({ color: 0xe5b95c, roughness: 0.4 });
        const ktxOchreShadeMat = new THREE.MeshStandardMaterial({ color: 0xc99b3b, roughness: 0.45 });
        const ktxWhiteWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 });
        const ktxPillarGreyMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e8, roughness: 0.42 });
        const ktxGroundUnderMat = new THREE.MeshStandardMaterial({ color: 0x525a62, roughness: 0.55 });
        const ktxLampPoleMat = new THREE.MeshStandardMaterial({ color: 0x6c7680, metalness: 0.35, roughness: 0.38 });
        const ktxLeafBrightMat = new THREE.MeshStandardMaterial({ color: 0x76b83d, roughness: 0.45 });
        const ktxLeafMidMat = new THREE.MeshStandardMaterial({ color: 0x569428, roughness: 0.48 });
        const ktxLeafDarkMat = new THREE.MeshStandardMaterial({ color: 0x386b18, roughness: 0.52 });
        const ktxFlowerYellowMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35 });

        // 1. Mặt sân bê tông xám (#b4bdc4) có vành cung xám đậm (#7c868e) & lưới mạch đường kẻ đen hội tụ
        const plazaCanvas = document.createElement('canvas');
        plazaCanvas.width = 512;
        plazaCanvas.height = 256;
        const pzCtx = plazaCanvas.getContext('2d');

        // Nền vành ngoài xám đậm (#7c868e)
        pzCtx.fillStyle = '#7c868e';
        pzCtx.fillRect(0, 0, 512, 256);

        // Vùng tâm sân hình bầu dục màu xám sáng (#b4bdc4)
        pzCtx.fillStyle = '#b4bdc4';
        pzCtx.beginPath();
        pzCtx.ellipse(256, 178, 215, 112, 0, Math.PI, Math.PI * 2);
        pzCtx.lineTo(471, 256);
        pzCtx.lineTo(41, 256);
        pzCtx.closePath();
        pzCtx.fill();

        // Đường kẻ phân ô mặt sân màu đen đậm hội tụ theo phối cảnh ảnh gốc
        pzCtx.strokeStyle = '#11161c';
        pzCtx.lineWidth = 4;
        [125, 195].forEach(y => {
          pzCtx.beginPath();
          pzCtx.moveTo(0, y);
          pzCtx.lineTo(512, y);
          pzCtx.stroke();
        });
        [
          [110, 60, 15, 256],
          [225, 45, 165, 256],
          [285, 45, 345, 256],
          [400, 60, 495, 256]
        ].forEach(([x1, y1, x2, y2]) => {
          pzCtx.beginPath();
          pzCtx.moveTo(x1, y1);
          pzCtx.lineTo(x2, y2);
          pzCtx.stroke();
        });

        // Đường cong viền đen phân tách mép thảm cỏ/bồn cây với mặt sân
        pzCtx.lineWidth = 5;
        pzCtx.beginPath();
        pzCtx.moveTo(0, 82);
        pzCtx.quadraticCurveTo(256, 22, 512, 82);
        pzCtx.stroke();

        const plazaMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(plazaCanvas), roughness: 0.46 })
        );
        plazaMesh.position.y = 0.04;
        plazaMesh.receiveShadow = true;
        bld.add(plazaMesh);

        // 2. Tầng Trệt (Piloti Ground Floor): Tường gạch thẻ nâu đỏ đậm (#7d3826) có vạch ngang trắng + Hệ cột trụ trắng xám chạy dọc hành lang
        const groundBrickCanvas = document.createElement('canvas');
        groundBrickCanvas.width = 512;
        groundBrickCanvas.height = 128;
        const gbCtx = groundBrickCanvas.getContext('2d');
        gbCtx.fillStyle = '#7d3826';
        gbCtx.fillRect(0, 0, 512, 128);

        // Vân gạch thẻ ngang màu đen & vạch trang trí trắng ngang
        gbCtx.strokeStyle = '#2b1008';
        gbCtx.lineWidth = 2;
        for (let y = 8; y < 128; y += 12) {
          gbCtx.beginPath(); gbCtx.moveTo(0, y); gbCtx.lineTo(512, y); gbCtx.stroke();
          const offset = (y / 12) % 2 === 0 ? 0 : 16;
          for (let x = offset; x < 512; x += 32) {
            gbCtx.beginPath(); gbCtx.moveTo(x, y); gbCtx.lineTo(x, y + 12); gbCtx.stroke();
          }
        }
        // Các cột phân khoang tầng trệt
        gbCtx.fillStyle = '#c4cdd6';
        [0, 96, 192, 288, 384, 480].forEach(px => {
          gbCtx.fillRect(px, 0, 14, 128);
          gbCtx.strokeStyle = '#11161c';
          gbCtx.lineWidth = 3;
          gbCtx.strokeRect(px, 0, 14, 128);
        });

        const groundWallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.30, 0.20, 0.42),
          [
            ktxGroundUnderMat, ktxGroundUnderMat, ktxGroundUnderMat, ktxGroundUnderMat,
            new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(groundBrickCanvas), roughness: 0.48 }),
            ktxGroundUnderMat
          ]
        );
        groundWallMesh.position.set(0.04, 0.18, -0.08);
        bld.add(groundWallMesh);

        // Dãy 9 cột trụ vuông màu trắng xám (#d8e0e8) chống tầng trệt dọc mặt tiền và bên hông trái
        for (let i = 0; i < 8; i++) {
          const px = -0.58 + i * 0.175;
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.036), ktxPillarGreyMat);
          pil.position.set(px, 0.185, 0.15);
          pil.castShadow = true;
          bld.add(pil);
        }
        [-0.02, -0.18].forEach(pz => {
          const sidePil = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.036), ktxPillarGreyMat);
          sidePil.position.set(-0.58, 0.185, pz);
          bld.add(sidePil);
        });

        // 3. Khối Lầu 4 Tầng Ký Túc Xá (Tầng 2 -> Tầng 5):
        // Vẽ chuẩn xác nhịp mặt đứng từ ảnh Ký túc xá.jpg:
        // - Khung dầm ngang & gờ mái trên cùng màu vàng kem ấm (#e5b95c)
        // - Mỗi cụm phòng gồm: [Hốc ban công xám #adb6be có cửa sổ & lan can sắt sọc đứng] + [Dải gạch thẻ đỏ #9e3f28 có 3 vạch trắng ngang] + [Mảng tường trắng #ffffff có ô thông gió xám trên cao]
        const frontDormCanvas = document.createElement('canvas');
        frontDormCanvas.width = 1024;
        frontDormCanvas.height = 512;
        const fdCtx = frontDormCanvas.getContext('2d');

        // Nền khung màu vàng kem ấm (#e5b95c)
        fdCtx.fillStyle = '#e5b95c';
        fdCtx.fillRect(0, 0, 1024, 512);

        const numFloors = 4;
        const topRoofBandH = 38;
        const floorH = (512 - topRoofBandH) / numFloors;
        const numUnits = 6;
        const unitW = 1024 / numUnits;

        // Vẽ đường viền mái vàng kem trên cùng
        fdCtx.strokeStyle = '#11161c';
        fdCtx.lineWidth = 4;
        fdCtx.strokeRect(2, 2, 1020, topRoofBandH - 2);

        for (let r = 0; r < numFloors; r++) {
          const y0 = topRoofBandH + r * floorH;
          const innerH = floorH - 14; // Chừa 14px dưới mỗi tầng làm dầm ngang màu vàng kem (#e5b95c)

          for (let u = 0; u < numUnits; u++) {
            const x0 = u * unitW;

            // --- Khoang A (Trái): Hốc Ban Công Xám (#adb6be) + Cửa Sổ Trong Hốc + Lan Can Sắt Sọc Đứng ---
            const balX = x0 + 6;
            const balW = unitW * 0.42;
            fdCtx.fillStyle = '#adb6be';
            fdCtx.fillRect(balX, y0, balW, innerH);
            // Mảng tường bóng đổ xám đậm hơn bên hông hốc ban công
            fdCtx.fillStyle = '#7e8891';
            fdCtx.fillRect(balX, y0, 14, innerH);
            // Cửa sổ/cửa đi bên trong ban công
            fdCtx.fillStyle = '#5c6670';
            fdCtx.fillRect(balX + 20, y0 + 14, balW - 26, innerH - 18);
            fdCtx.strokeStyle = '#11161c';
            fdCtx.lineWidth = 2.5;
            fdCtx.strokeRect(balX + 20, y0 + 14, balW - 26, innerH - 18);

            // Lan can sắt sọc đứng ở nửa dưới hốc ban công
            const railY = y0 + innerH * 0.56;
            const railH = innerH * 0.44;
            fdCtx.fillStyle = 'rgba(255,255,255,0.18)';
            fdCtx.fillRect(balX, railY, balW, railH);
            fdCtx.strokeStyle = '#11161c';
            fdCtx.lineWidth = 2.5;
            fdCtx.strokeRect(balX, railY, balW, railH);
            for (let rx = balX + 8; rx < balX + balW; rx += 8) {
              fdCtx.beginPath();
              fdCtx.moveTo(rx, railY);
              fdCtx.lineTo(rx, railY + railH);
              fdCtx.stroke();
            }
            fdCtx.strokeRect(balX, y0, balW, innerH);

            // --- Khoang B (Giữa): Dải Tường Gạch Đỏ (#9e3f28) Có Vân Gạch & 3 Vạch Trắng Ngang ---
            const brkX = balX + balW;
            const brkW = unitW * 0.19;
            fdCtx.fillStyle = '#9e3f28';
            fdCtx.fillRect(brkX, y0, brkW, innerH);
            // Vân gạch ngang
            fdCtx.strokeStyle = '#3b1309';
            fdCtx.lineWidth = 1.8;
            for (let by = y0 + 10; by < y0 + innerH; by += 11) {
              fdCtx.beginPath(); fdCtx.moveTo(brkX, by); fdCtx.lineTo(brkX + brkW, by); fdCtx.stroke();
            }
            // 3 vạch kẻ ngang màu trắng nổi bật trên nền gạch đỏ (đúng chi tiết trong ảnh Ký túc xá.jpg)
            fdCtx.fillStyle = '#ffffff';
            [0.25, 0.52, 0.78].forEach(ratio => {
              fdCtx.fillRect(brkX + 4, y0 + innerH * ratio, brkW - 8, 3.5);
            });
            fdCtx.strokeStyle = '#11161c';
            fdCtx.lineWidth = 2.5;
            fdCtx.strokeRect(brkX, y0, brkW, innerH);

            // --- Khoang C (Phải): Mảng Tường Trắng Sáng (#ffffff) Có Ô Thông Gió Xám Viền Đen Ở Trên Cao ---
            const whtX = brkX + brkW;
            const whtW = (x0 + unitW - 4) - whtX;
            fdCtx.fillStyle = '#ffffff';
            fdCtx.fillRect(whtX, y0, whtW, innerH);
            fdCtx.strokeRect(whtX, y0, whtW, innerH);

            // Ô thông gió hình chữ nhật nhỏ màu xám đậm trên mảng tường trắng
            fdCtx.fillStyle = '#6c757d';
            fdCtx.fillRect(whtX + whtW * 0.24, y0 + 14, whtW * 0.52, 13);
            fdCtx.strokeRect(whtX + whtW * 0.24, y0 + 14, whtW * 0.52, 13);
          }

          // Dầm ngang màu vàng kem (#e5b95c) dưới mỗi tầng
          fdCtx.fillStyle = '#e5b95c';
          fdCtx.fillRect(0, y0 + innerH, 1024, 14);
          fdCtx.strokeStyle = '#11161c';
          fdCtx.lineWidth = 3.5;
          fdCtx.strokeRect(0, y0 + innerH, 1024, 14);
        }

        // Texture Mặt Hông Bên Trái (2 khoang tường trắng lớn kẹp dải gạch đỏ ở giữa + dầm ngang vàng kem mỗi tầng đúng theo ảnh gốc)
        const sideDormCanvas = document.createElement('canvas');
        sideDormCanvas.width = 512;
        sideDormCanvas.height = 512;
        const sdCtx = sideDormCanvas.getContext('2d');
        sdCtx.fillStyle = '#d4a64a';
        sdCtx.fillRect(0, 0, 512, 512);
        sdCtx.strokeStyle = '#11161c';
        sdCtx.lineWidth = 4;
        sdCtx.strokeRect(2, 2, 508, topRoofBandH - 2);

        for (let r = 0; r < numFloors; r++) {
          const y0 = topRoofBandH + r * floorH;
          const innerH = floorH - 14;
          // 2 mảng tường trắng hai bên
          sdCtx.fillStyle = '#e8eef5';
          sdCtx.fillRect(14, y0, 206, innerH);
          sdCtx.strokeRect(14, y0, 206, innerH);
          sdCtx.fillRect(284, y0, 214, innerH);
          sdCtx.strokeRect(284, y0, 214, innerH);
          // Dải gạch đỏ ở giữa hông trái
          sdCtx.fillStyle = '#9e3f28';
          sdCtx.fillRect(220, y0, 64, innerH);
          sdCtx.strokeRect(220, y0, 64, innerH);
          sdCtx.fillStyle = '#ffffff';
          sdCtx.fillRect(228, y0 + innerH * 0.5, 48, 4);
          // Dầm vàng kem ngăn tầng
          sdCtx.fillStyle = '#d4a64a';
          sdCtx.fillRect(0, y0 + innerH, 512, 14);
          sdCtx.strokeRect(0, y0 + innerH, 512, 14);
        }

        const frontDormTex = new THREE.CanvasTexture(frontDormCanvas);
        frontDormTex.anisotropy = 4;
        const sideDormTex = new THREE.CanvasTexture(sideDormCanvas);
        sideDormTex.anisotropy = 4;

        const frontDormMat = new THREE.MeshStandardMaterial({ map: frontDormTex, roughness: 0.38 });
        const sideDormMat = new THREE.MeshStandardMaterial({ map: sideDormTex, roughness: 0.42 });

        const dormUpperBlock = new THREE.Mesh(
          new THREE.BoxGeometry(1.36, 0.72, 0.48),
          [ktxOchreShadeMat, sideDormMat, ktxOchreBeamMat, ktxOchreShadeMat, frontDormMat, ktxWhiteWallMat]
        );
        dormUpperBlock.position.set(0.04, 0.64, -0.05);
        dormUpperBlock.castShadow = true;
        dormUpperBlock.receiveShadow = true;
        bld.add(dormUpperBlock);

        // 4. Bốn Cột Đèn Cầu Tròn Trang Trí Đúng Thứ Tự Màu Sắc Từ Trái Sang Phải:
        // Đỏ (#d9382e) — Vàng (#ebae26) — Tím (#9b59b6) — Xanh lá (#7cc242)
        const lampSpecs = [
          { x: -0.44, z: 0.25, h: 0.34, r: 0.058, color: 0xd9382e }, // Cầu Đỏ bên trái
          { x: -0.04, z: 0.24, h: 0.29, r: 0.048, color: 0xebae26 }, // Cầu Vàng ở giữa
          { x:  0.46, z: 0.22, h: 0.25, r: 0.040, color: 0x9b59b6 }, // Cầu Tím bên phải bảng hiệu
          { x:  0.58, z: 0.25, h: 0.28, r: 0.048, color: 0x7cc242 }  // Cầu Xanh lá ngoài cùng bên phải
        ];
        lampSpecs.forEach(L => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, L.h, 12), ktxLampPoleMat);
          pole.position.set(L.x, 0.08 + L.h / 2, L.z);
          pole.castShadow = true;

          // Cổ đế đỡ quả cầu đèn
          const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.018, 12), ktxLampPoleMat);
          collar.position.set(L.x, 0.08 + L.h, L.z);

          // Quả cầu đèn màu bóng sáng
          const globe = new THREE.Mesh(
            new THREE.SphereGeometry(L.r, 18, 18),
            new THREE.MeshStandardMaterial({ color: L.color, roughness: 0.24, metalness: 0.08 })
          );
          globe.position.set(L.x, 0.08 + L.h + L.r * 0.85, L.z);
          globe.castShadow = true;

          bld.add(pole, collar, globe);
        });

        // 5. Bảng Hiệu Đá Granite Nâu Hồng VKU Đặt Bên Phải Tiền Cảnh (Có cờ Hàn - Việt, chữ VKU 3 màu nổi & tên trường)
        const stoneSideMat = new THREE.MeshStandardMaterial({ color: 0x9c6d5c, roughness: 0.46 });
        const stoneFrontMat = new THREE.MeshStandardMaterial({ map: createGateStoneTexture(), roughness: 0.38 });
        const vkuSignMonolith = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.29, 0.065),
          [stoneSideMat, stoneSideMat, stoneSideMat, stoneSideMat, stoneFrontMat, stoneSideMat]
        );
        vkuSignMonolith.position.set(0.22, 0.23, 0.23);
        vkuSignMonolith.rotation.y = -0.12;
        vkuSignMonolith.rotation.x = -0.08;
        vkuSignMonolith.castShadow = true;
        bld.add(vkuSignMonolith);

        // 6. Luống Cây Bụi Xanh Rắc Hoa Vàng Chạy Dọc Tiền Cảnh Bên Phải (Ôm dưới chân bảng đá VKU) & Cụm Cây Xanh Cao Bên Trái
        // Luống cây bụi có hoa vàng bên phải (từ x = -0.08 đến x = 0.72)
        for (let i = 0; i < 9; i++) {
          const bx = -0.06 + i * 0.095;
          const bz = 0.31 + (i * 0.008);
          const bushR = 0.065 + (i % 2) * 0.015;
          const bush = new THREE.Mesh(
            new THREE.SphereGeometry(bushR, 12, 12),
            i % 2 === 0 ? ktxLeafBrightMat : ktxLeafMidMat
          );
          bush.scale.set(1.25, 0.85, 0.95);
          bush.position.set(bx, 0.11, bz);
          bush.castShadow = true;
          bld.add(bush);

          // Các bông hoa 5 cánh màu vàng tươi điểm xuyết trên mặt luống cây bụi
          const flw1 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), ktxFlowerYellowMat);
          flw1.position.set(bx - 0.02, 0.145, bz + 0.045);
          const flw2 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), ktxFlowerYellowMat);
          flw2.position.set(bx + 0.025, 0.125, bz + 0.052);
          bld.add(flw1, flw2);
        }

        // Hàng cây xanh tán tròn nhiều lớp bên góc trái (từ tiền cảnh vòng ra sau hông trái tòa nhà)
        const leftTrees = [
          [-0.68, 0.30, 0.34, 0.15, ktxLeafBrightMat],
          [-0.62, 0.20, 0.36, 0.12, ktxLeafMidMat],
          [-0.50, 0.14, 0.35, 0.09, ktxLeafBrightMat],
          [-0.38, 0.11, 0.34, 0.07, ktxLeafMidMat],
          [-0.66, 0.42, 0.12, 0.16, ktxLeafMidMat],
          [-0.60, 0.34, -0.06, 0.14, ktxLeafDarkMat]
        ];
        leftTrees.forEach(([tx, ty, tz, tr, mat]) => {
          const foliage = new THREE.Mesh(new THREE.SphereGeometry(tr, 14, 14), mat);
          foliage.scale.set(1.05, 1.1, 0.95);
          foliage.position.set(tx, ty, tz);
          foliage.castShadow = true;
          bld.add(foliage);
        });
      } else if (tile.id === 34) {
        // PHÒNG LAB MÁY TÍNH / LAB IT (Phòng Lab IT.jpg): Chuẩn bảng màu & chi tiết 3 hàng bàn máy tính, màn hình iMac + màn hình xám, bó dây cáp & ghế xoay (không lấy nhân vật)
        const labCreamFloorMat = new THREE.MeshStandardMaterial({ color: 0xf3f0df, roughness: 0.44 });
        const labDeskFrontMat = new THREE.MeshStandardMaterial({ color: 0x454b66, roughness: 0.42 });
        const labDeskTopMat = new THREE.MeshStandardMaterial({ color: 0x626987, roughness: 0.38 });
        const labDeskSideMat = new THREE.MeshStandardMaterial({ color: 0x33384d, roughness: 0.48 });
        const labChairMat = new THREE.MeshStandardMaterial({ color: 0x3f4659, roughness: 0.45 });
        const labChairRimMat = new THREE.MeshStandardMaterial({ color: 0x525a70, roughness: 0.4 });
        const labCableBlackMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.5 });

        // 1. Sàn phòng Lab & Tường hậu màu kem ấm (#f3f0df) + Thanh gờ cáp đen ngang lối đi giữa ở cuối phòng
        const floor = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.96), labCreamFloorMat);
        floor.position.y = 0.04;
        floor.receiveShadow = true;

        // Tường hậu với dải ruy-băng mũi tên Chevron 3 màu (Đỏ - Vàng - Xanh dương đậm) trên đỉnh
        const wallCanvas = document.createElement('canvas');
        wallCanvas.width = 1024;
        wallCanvas.height = 512;
        const wCtx = wallCanvas.getContext('2d');
        wCtx.fillStyle = '#f3f0df';
        wCtx.fillRect(0, 0, 1024, 512);

        const barH = 44;
        // Dải Đỏ bên trái (#df1b1b)
        wCtx.fillStyle = '#df1b1b';
        wCtx.beginPath();
        wCtx.moveTo(0, 0);
        wCtx.lineTo(230, 0);
        wCtx.lineTo(252, barH / 2);
        wCtx.lineTo(230, barH);
        wCtx.lineTo(0, barH);
        wCtx.closePath();
        wCtx.fill();

        // Dải Vàng ở giữa (#eac124) cách dải đỏ bởi khe mũi tên trắng
        wCtx.fillStyle = '#eac124';
        wCtx.beginPath();
        wCtx.moveTo(246, 0);
        wCtx.lineTo(656, 0);
        wCtx.lineTo(678, barH / 2);
        wCtx.lineTo(656, barH);
        wCtx.lineTo(246, barH);
        wCtx.lineTo(268, barH / 2);
        wCtx.closePath();
        wCtx.fill();

        // Dải Xanh dương đậm bên phải (#0909d9) cách dải vàng bởi khe mũi tên trắng
        wCtx.fillStyle = '#0909d9';
        wCtx.beginPath();
        wCtx.moveTo(672, 0);
        wCtx.lineTo(1024, 0);
        wCtx.lineTo(1024, barH);
        wCtx.lineTo(672, barH);
        wCtx.lineTo(694, barH / 2);
        wCtx.closePath();
        wCtx.fill();

        const wallTex = new THREE.CanvasTexture(wallCanvas);
        wallTex.anisotropy = 4;
        const backWall = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.86, 0.05),
          [labCreamFloorMat, labCreamFloorMat, labCreamFloorMat, labCreamFloorMat, new THREE.MeshBasicMaterial({ map: wallTex }), labCreamFloorMat]
        );
        backWall.position.set(0, 0.47, -0.45);
        bld.add(floor, backWall);

        // Gờ nẹp cáp màu đen + xám chạy ngang lối đi giữa ở hàng bàn cuối cùng (khớp đúng chi tiết giữa phòng trong ảnh)
        const aisleBarBlack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.06), labCableBlackMat);
        aisleBarBlack.position.set(0, 0.095, -0.27);
        const aisleBarGrey = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 0.065), new THREE.MeshStandardMaterial({ color: 0x6b7280 }));
        aisleBarGrey.position.set(0, 0.115, -0.27);
        bld.add(aisleBarBlack, aisleBarGrey);

        // 2. Hàm tạo Texture mặt lưng màn hình máy tính (Màn hình LCD xám tím #8e8d99 & Màn hình iMac bạc sáng #e4e6eb có logo Táo khuyết)
        function createMonitorBackTexture(isIMac, hasHullLogo) {
          const mc = document.createElement('canvas');
          mc.width = 256;
          mc.height = 192;
          const mCtx = mc.getContext('2d');

          if (isIMac) {
            // Màn hình iMac màu bạc sáng (#e4e6eb - #cfd3dc) ở bàn thứ 2 hàng cuối bên trái
            const grad = mCtx.createLinearGradient(0, 0, 256, 192);
            grad.addColorStop(0, '#eef0f4');
            grad.addColorStop(0.6, '#d9dde5');
            grad.addColorStop(1, '#b8bec9');
            mCtx.fillStyle = grad;
            mCtx.fillRect(0, 0, 256, 192);
            mCtx.strokeStyle = '#111827';
            mCtx.lineWidth = 8;
            mCtx.strokeRect(4, 4, 248, 184);

            // Logo quả táo màu xám đậm ở chính giữa trên
            mCtx.fillStyle = '#6c727f';
            mCtx.beginPath();
            mCtx.arc(122, 54, 14, 0, Math.PI * 2);
            mCtx.arc(134, 54, 14, 0, Math.PI * 2);
            mCtx.fill();
            mCtx.fillStyle = '#e4e6eb';
            mCtx.beginPath();
            mCtx.arc(146, 52, 8, 0, Math.PI * 2);
            mCtx.fill();
            // Lá táo trên đỉnh
            mCtx.fillStyle = '#6c727f';
            mCtx.beginPath();
            mCtx.ellipse(131, 33, 4, 8, 0.45, 0, Math.PI * 2);
            mCtx.fill();

            // Chân đế chữ L màu bạc & lỗ tròn luồn dây ở giữa chân đế
            mCtx.fillStyle = '#d1d5db';
            mCtx.strokeStyle = '#111827';
            mCtx.lineWidth = 5;
            mCtx.beginPath();
            mCtx.moveTo(106, 92);
            mCtx.lineTo(150, 92);
            mCtx.lineTo(160, 188);
            mCtx.lineTo(96, 188);
            mCtx.closePath();
            mCtx.fill();
            mCtx.stroke();

            mCtx.fillStyle = '#8e95a5';
            mCtx.beginPath();
            mCtx.arc(128, 146, 12, 0, Math.PI * 2);
            mCtx.fill();
            mCtx.stroke();
          } else {
            // Màn hình LCD tiêu chuẩn màu xám tím (#8e8d99 - #777682) có gờ chữ nhật nổi phía sau
            const grad = mCtx.createLinearGradient(0, 0, 220, 192);
            grad.addColorStop(0, '#9a99a6');
            grad.addColorStop(0.65, '#858491');
            grad.addColorStop(1, '#6e6d7a');
            mCtx.fillStyle = grad;
            mCtx.fillRect(0, 0, 256, 192);
            mCtx.strokeStyle = '#111827';
            mCtx.lineWidth = 8;
            mCtx.strokeRect(4, 4, 248, 184);

            // Chữ "HULL" ở màn hình góc trái hàng cuối cùng (khớp đúng chi tiết trong ảnh)
            if (hasHullLogo) {
              mCtx.fillStyle = '#27272a';
              mCtx.font = '700 22px Inter, sans-serif';
              mCtx.textAlign = 'center';
              mCtx.fillText('HULL', 128, 38);
            }

            // Khung gờ chữ nhật phía sau màn hình & trụ cổ chân đế
            mCtx.fillStyle = '#7c7b88';
            mCtx.strokeStyle = '#111827';
            mCtx.lineWidth = 5;
            mCtx.fillRect(68, 56, 120, 62);
            mCtx.strokeRect(68, 56, 120, 62);

            mCtx.fillStyle = '#686774';
            mCtx.fillRect(112, 86, 32, 102);
            mCtx.strokeRect(112, 86, 32, 102);
          }

          const tex = new THREE.CanvasTexture(mc);
          tex.anisotropy = 4;
          return tex;
        }

        const stdMonitorMat = new THREE.MeshBasicMaterial({ map: createMonitorBackTexture(false, false) });
        const hullMonitorMat = new THREE.MeshBasicMaterial({ map: createMonitorBackTexture(false, true) });
        const imacMonitorMat = new THREE.MeshBasicMaterial({ map: createMonitorBackTexture(true, false) });
        const monScreenFrontMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25 });
        const monEdgeGreyMat = new THREE.MeshStandardMaterial({ color: 0x777682, roughness: 0.4 });
        const imacEdgeSilverMat = new THREE.MeshStandardMaterial({ color: 0xd9dde5, roughness: 0.3 });

        // 3. Dựng 3 Hàng Bàn Máy Tính x 2 Dãy (Trái & Phải), mỗi dãy có 2 khoang bàn ghép sát nhau
        // Hàng 0: Hàng cuối phòng (z = -0.25) | Hàng 1: Hàng giữa (z = 0.03) | Hàng 2: Hàng tiền cảnh (z = 0.31)
        const rowZList = [-0.25, 0.03, 0.31];
        const sideXCenters = [-0.41, 0.41]; // Dãy bàn trái & Dãy bàn phải (chừa lối đi kem ở giữa x = 0)

        rowZList.forEach((rz, rIdx) => {
          sideXCenters.forEach((sx, sIdx) => {
            const deskGroup = new THREE.Group();
            deskGroup.position.set(sx, 0.08, rz);

            // Thân bàn màu xanh tím than (#454b66) chia 2 khoang bàn đôi
            const deskBody = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.16, 0.17), labDeskFrontMat);
            deskBody.position.set(0, 0.08, 0);
            deskBody.castShadow = true;
            deskBody.receiveShadow = true;

            // Vách hồi tối màu (#33384d) ở 2 đầu bàn và khe ngăn giữa 2 khoang bàn
            [-0.301, 0, 0.301].forEach((px, pIdx) => {
              const divider = new THREE.Mesh(
                new THREE.BoxGeometry(pIdx === 1 ? 0.012 : 0.016, 0.162, 0.174),
                pIdx === 1 ? labCableBlackMat : labDeskSideMat
              );
              divider.position.set(px, 0.08, 0);
              deskGroup.add(divider);
            });

            // Mặt bàn màu xanh xám sáng hơn (#626987) có gờ vát nhẹ nhô ra
            const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.024, 0.20), labDeskTopMat);
            deskTop.position.set(0, 0.17, 0);
            const deskTopRim = new THREE.Mesh(new THREE.BoxGeometry(0.635, 0.008, 0.205), labCableBlackMat);
            deskTopRim.position.set(0, 0.158, 0);
            deskGroup.add(deskBody, deskTop, deskTopRim);

            // Mỗi dãy bàn có 2 máy tính (máy ngoài & máy trong) + ghế xoay + bó 3 dây cáp đen thả xuống mặt trước bàn
            [-0.155, 0.155].forEach((mx, mIdx) => {
              // Xác định đúng vị trí màn hình iMac bạc (Hàng cuối rIdx=0, dãy trái sIdx=0, máy bên phải mIdx=1)
              // và màn hình có chữ HULL (Hàng cuối rIdx=0, dãy trái sIdx=0, máy bên trái mIdx=0)
              const isIMac = (rIdx === 0 && sIdx === 0 && mIdx === 1);
              const isHull = (rIdx === 0 && sIdx === 0 && mIdx === 0);

              const backMat = isIMac ? imacMonitorMat : (isHull ? hullMonitorMat : stdMonitorMat);
              const edgeMat = isIMac ? imacEdgeSilverMat : monEdgeGreyMat;

              // Màn hình quay mặt lưng về phía người xem (mặt +Z hiển thị lưng màn hình giống hệt góc chụp trong ảnh)
              const monW = isIMac ? 0.21 : 0.20;
              const monH = isIMac ? 0.165 : 0.155;
              const monitorMesh = new THREE.Mesh(
                new THREE.BoxGeometry(monW, monH, 0.022),
                [edgeMat, edgeMat, edgeMat, edgeMat, backMat, monScreenFrontMat]
              );
              monitorMesh.position.set(mx, 0.265, 0.02);
              monitorMesh.rotation.x = -0.08;
              monitorMesh.castShadow = true;
              deskGroup.add(monitorMesh);

              // Bó 3 sợi dây cáp đen uốn cong từ chân màn hình thả dọc xuống mặt trước bàn (đặc trưng nổi bật của ảnh Phòng Lab IT.jpg)
              [-0.012, 0, 0.012].forEach((cxOff, cIdx) => {
                // Đoạn cáp vòng qua mép bàn trên
                const upperCable = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.07, 8), labCableBlackMat);
                upperCable.position.set(mx + cxOff, 0.195, 0.065);
                upperCable.rotation.x = 0.55;
                upperCable.rotation.z = (cIdx - 1) * 0.08;

                // Đoạn cáp buông thẳng hơi uốn nhẹ dọc thân trước của bàn xuống sát sàn
                const lowerCable = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.175, 8), labCableBlackMat);
                lowerCable.position.set(mx + cxOff + (cIdx - 1) * 0.004, 0.088, 0.092);
                lowerCable.rotation.z = (cIdx - 1) * 0.06 + (sIdx === 0 ? -0.08 : 0.08);
                deskGroup.add(upperCable, lowerCable);
              });

              // Ghế xoay phòng máy màu xám xanh đậm (#3f4659) bo tròn góc đặt phía sau bàn (không lấy nhân vật ngồi trên ghế)
              const chairX = mx + (sIdx === 0 ? 0.045 : -0.045);
              const chairGroup = new THREE.Group();
              chairGroup.position.set(chairX, 0.0, -0.075);

              // Lưng ghế bo tròn đỉnh có viền sáng (#525a70)
              const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.028), labChairMat);
              chairBack.position.y = 0.17;
              const chairTopArch = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.028, 16), labChairRimMat);
              chairTopArch.rotation.x = Math.PI / 2;
              chairTopArch.scale.set(1.0, 0.55, 1.0);
              chairTopArch.position.y = 0.26;
              chairGroup.add(chairBack, chairTopArch);

              deskGroup.add(chairGroup);
            });

            bld.add(deskGroup);
          });
        });
      } else if (tile.id === 35) {
        // CỬA HÀNG TIỆN LỢI / MINI MẮC (Mini Mắc.jpg): Chuẩn bảng màu, tỷ lệ hình thang & bảng hiệu từ ảnh gốc
        const mmRedMat = new THREE.MeshStandardMaterial({ color: 0xcc3728, roughness: 0.38 });
        const mmDarkRedUnderMat = new THREE.MeshStandardMaterial({ color: 0x4a150d, roughness: 0.48 });
        const mmGreyWallMat = new THREE.MeshStandardMaterial({ color: 0xb8b8b8, roughness: 0.42 });
        const mmLightGreyMat = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.38 });
        const mmWhiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.32 });
        const mmBlackOutlineMat = new THREE.MeshStandardMaterial({ color: 0x180c08, roughness: 0.5 });

        // 1. Mặt sân trước màu cát kem ấm (#decfb9) có đường vân gạch lát (#cdbba2) & viền cong đen sát chân tường
        const groundCanvas = document.createElement('canvas');
        groundCanvas.width = 512;
        groundCanvas.height = 256;
        const grCtx = groundCanvas.getContext('2d');
        grCtx.fillStyle = '#decfb9';
        grCtx.fillRect(0, 0, 512, 256);

        // Các dải đường lát sân màu nâu kem nhạt (#cdbba2) hội tụ theo phối cảnh ở giữa sân
        grCtx.strokeStyle = '#cdbba2';
        grCtx.lineWidth = 10;
        grCtx.lineCap = 'round';
        [
          [215, 35, 165, 250],
          [305, 35, 345, 250],
          [110, 120, 390, 115],
          [145, 175, 365, 168],
          [42, 130, 125, 245]
        ].forEach(([x1, y1, x2, y2]) => {
          grCtx.beginPath();
          grCtx.moveTo(x1, y1);
          grCtx.lineTo(x2, y2);
          grCtx.stroke();
        });

        // Đường viền đen cong nhẹ ngăn cách mặt sân và chân công trình
        grCtx.strokeStyle = '#180c08';
        grCtx.lineWidth = 5;
        grCtx.beginPath();
        grCtx.moveTo(0, 48);
        grCtx.quadraticCurveTo(256, 12, 512, 48);
        grCtx.stroke();

        const groundPlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(groundCanvas), roughness: 0.46 })
        );
        groundPlaza.position.y = 0.04;
        groundPlaza.receiveShadow = true;
        bld.add(groundPlaza);

        // 2. Hai Cánh Tường Cong Hai Bên (Tường xám #b8b8b8 + Bóng đổ xám đậm #8e8e8e + Mái hiên đỏ vát nghiêng + Dải ô cam #eb8c26 + Viền mái đỏ trên cùng)
        function createMiniMacWingTexture(isLeft) {
          const wc = document.createElement('canvas');
          wc.width = 512;
          wc.height = 512;
          const wCtx = wc.getContext('2d');

          // Tường dưới màu xám trung tính (#b8b8b8)
          wCtx.fillStyle = '#b8b8b8';
          wCtx.fillRect(0, 230, 512, 282);

          // Dải bóng đổ xám đậm (#8a8a8a) ngay dưới gầm mái hiên đỏ
          wCtx.fillStyle = '#8a8a8a';
          wCtx.fillRect(0, 230, 512, 44);

          // Mái hiên đỏ gạch (#cc3728) phía dưới dải cam
          wCtx.fillStyle = '#cc3728';
          wCtx.fillRect(0, 152, 512, 78);

          // Dải cổ mái màu cam (#eb8c26) chia thành các ô chuyển sắc cam đậm/nhạt (#d47619 - #f29a38) như ảnh gốc
          const orangeShades = ['#d47619', '#eb8c26', '#f29a38', '#e08220', '#eb8c26'];
          const numPanels = 5;
          const panelW = 512 / numPanels;
          for (let i = 0; i < numPanels; i++) {
            const idx = isLeft ? i : (numPanels - 1 - i);
            wCtx.fillStyle = orangeShades[idx % orangeShades.length];
            wCtx.fillRect(i * panelW, 56, panelW + 1, 96);
            wCtx.strokeStyle = '#6e320c';
            wCtx.lineWidth = 3;
            wCtx.strokeRect(i * panelW, 56, panelW, 96);
          }

          // Viền gờ mái đỏ gạch (#cc3728) trên cùng
          wCtx.fillStyle = '#cc3728';
          wCtx.fillRect(0, 0, 512, 56);
          // Vệt sáng cam đỏ nhạt dọc mép trên
          wCtx.fillStyle = '#e0533c';
          wCtx.fillRect(0, 6, 512, 12);

          // Các đường kẻ viền đen đậm phân tầng đúng phong cách line-art của ảnh
          wCtx.strokeStyle = '#180c08';
          wCtx.lineWidth = 7;
          [4, 56, 152, 230, 508].forEach(y => {
            wCtx.beginPath();
            wCtx.moveTo(0, y);
            wCtx.lineTo(512, y);
            wCtx.stroke();
          });

          // Nẹp viền trắng sáng sát mép ngoài cùng của hai cánh tường
          const outerX = isLeft ? 0 : 494;
          wCtx.fillStyle = '#f5f5f5';
          wCtx.fillRect(outerX, 230, 18, 282);
          wCtx.strokeRect(outerX, 230, 18, 282);

          const tex = new THREE.CanvasTexture(wc);
          tex.anisotropy = 4;
          return tex;
        }

        // Bố trí mỗi bên 2 phân đoạn cánh xếp cong nhẹ ôm lấy khối tháp giữa, kèm mái hiên đỏ 3D vát nghiêng nhô ra ở đầu hồi
        [-1, 1].forEach(dir => {
          const isLeft = dir < 0;
          const wingFrontMat = new THREE.MeshStandardMaterial({ map: createMiniMacWingTexture(isLeft), roughness: 0.4 });

          // Khối cánh chính uốn cong theo phối cảnh mắt cá
          const wingBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.68, 0.42),
            [mmGreyWallMat, mmGreyWallMat, mmRedMat, mmGreyWallMat, wingFrontMat, mmGreyWallMat]
          );
          wingBox.position.set(dir * 0.48, 0.41, -0.03);
          wingBox.rotation.y = -dir * 0.24;
          wingBox.rotation.z = dir * 0.04;
          wingBox.castShadow = true;
          bld.add(wingBox);

          // Mái hiên đỏ gạch 3D vát nghiêng nhô ra dọc theo thân cánh và vẩy nhẹ ở 2 đầu ngoài cùng
          const awningMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.60, 0.075, 0.12),
            [mmRedMat, mmRedMat, mmRedMat, mmDarkRedUnderMat, mmRedMat, mmRedMat]
          );
          awningMesh.position.set(dir * 0.49, 0.48, 0.17);
          awningMesh.rotation.y = -dir * 0.24;
          awningMesh.rotation.x = 0.35;
          awningMesh.rotation.z = dir * 0.05;
          bld.add(awningMesh);

          // Gờ mái đỏ trên cùng của hai cánh nhô nhẹ
          const topCapRim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.055, 0.45), mmRedMat);
          topCapRim.position.set(dir * 0.48, 0.74, -0.02);
          topCapRim.rotation.y = -dir * 0.24;
          topCapRim.rotation.z = dir * 0.04;
          bld.add(topCapRim);
        });

        // 3. Khối Tháp Cổng Chính Giữa (Hình thang hơi thu nhỏ lên đỉnh, nền xám #c2c2c2, viền cạnh trắng #f5f5f5, bảng hiệu xanh lá "MINI MẮC" & cửa kính xanh sáng)
        const towerCanvas = document.createElement('canvas');
        towerCanvas.width = 1024;
        towerCanvas.height = 1024;
        const twCtx = towerCanvas.getContext('2d');

        // Nền mặt tiền tháp màu xám bạc (#c2c2c2)
        twCtx.fillStyle = '#c2c2c2';
        twCtx.fillRect(0, 0, 1024, 1024);

        // Dải bóng đổ xám đậm (#8e8e8e) sát dưới gờ mái đỏ đỉnh tháp
        twCtx.fillStyle = '#8e8e8e';
        twCtx.fillRect(0, 0, 1024, 34);

        // Hai dải viền trắng sáng (#f5f5f5) dọc theo hai mép trái & phải của mặt tiền tháp (đúng chi tiết viền sáng trong ảnh)
        twCtx.fillStyle = '#f5f5f5';
        twCtx.fillRect(0, 34, 28, 990);
        twCtx.fillRect(996, 34, 28, 990);

        // --- BẢNG HIỆU XANH LÁ CÂY ĐẬM "MINI MẮC" (y: 88 -> 455) ---
        const signX = 68, signY = 92, signW = 888, signH = 356;

        // Khung viền đen dày hơi vòm nhẹ ở cạnh trên theo phối cảnh ảnh gốc
        twCtx.save();
        twCtx.beginPath();
        twCtx.moveTo(signX, signY + 18);
        twCtx.quadraticCurveTo(512, signY - 16, signX + signW, signY + 18);
        twCtx.lineTo(signX + signW + 10, signY + signH);
        twCtx.quadraticCurveTo(512, signY + signH - 12, signX - 10, signY + signH);
        twCtx.closePath();
        twCtx.fillStyle = '#146b3a';
        twCtx.fill();
        twCtx.lineWidth = 18;
        twCtx.strokeStyle = '#120a06';
        twCtx.stroke();

        // Vẽ Icon Xe Đẩy Siêu Thị Màu Trắng ở bên trái bảng hiệu (x: 115..295, y: 175..335)
        twCtx.strokeStyle = '#ffffff';
        twCtx.fillStyle = '#ffffff';
        twCtx.lineCap = 'round';
        twCtx.lineJoin = 'round';

        // Tay đẩy & trục khung xe đẩy
        twCtx.lineWidth = 12;
        twCtx.beginPath();
        twCtx.moveTo(118, 192);
        twCtx.quadraticCurveTo(148, 190, 156, 215);
        twCtx.lineTo(172, 298);
        twCtx.lineTo(268, 298);
        twCtx.stroke();

        // Lồng giỏ xe đẩy có nan lưới đan chéo
        twCtx.lineWidth = 10;
        twCtx.beginPath();
        twCtx.moveTo(158, 222);
        twCtx.quadraticCurveTo(228, 212, 292, 224);
        twCtx.lineTo(274, 276);
        twCtx.quadraticCurveTo(220, 272, 168, 278);
        twCtx.closePath();
        twCtx.stroke();

        // Các nan dọc & ngang trong giỏ xe
        twCtx.lineWidth = 6;
        [192, 220, 248, 272].forEach(gx => {
          twCtx.beginPath();
          twCtx.moveTo(gx, 218);
          twCtx.lineTo(gx - 6, 275);
          twCtx.stroke();
        });
        [238, 256].forEach(gy => {
          twCtx.beginPath();
          twCtx.moveTo(164, gy);
          twCtx.lineTo(282, gy);
          twCtx.stroke();
        });

        // 2 bánh xe tròn phía dưới xe đẩy
        [182, 252].forEach(wx => {
          twCtx.lineWidth = 9;
          twCtx.beginPath();
          twCtx.arc(wx, 322, 14, 0, Math.PI * 2);
          twCtx.stroke();
        });

        // Chữ lớn "MINI MẮC" màu trắng kem bo tròn đầy đặn ở giữa-phải bảng hiệu
        twCtx.fillStyle = '#ffffff';
        twCtx.font = '900 116px Inter, sans-serif';
        twCtx.textAlign = 'left';
        twCtx.fillText('MINI MẮC', 322, 312);

        // Dòng chữ nhỏ vui nhộn ở góc dưới bên phải: "Hotline: 0 TIỀN 0 BẠC 0 NÊN VÀO"
        twCtx.fillStyle = '#e2f5ea';
        twCtx.font = '800 23px Inter, sans-serif';
        twCtx.textAlign = 'right';
        twCtx.fillText('Hotline: 0 TIỀN 0 BẠC 0 NÊN VÀO', 918, 412);
        twCtx.restore();

        // --- HỆ CỬA KÍNH LỚN MÀU XANH BĂNG SÁNG (#a3dcf5) Ở TẦNG TRỆT (y: 525 -> 1020) ---
        const drX = 148, drY = 528, drW = 728, drH = 492;

        // Hốc lanh-tô phía trên cửa kính màu xám đậm (#7a8b94) và 2 hốc tường bên màu trắng sáng
        twCtx.fillStyle = '#f8fafc';
        twCtx.fillRect(drX - 22, drY, 22, drH);
        twCtx.fillRect(drX + drW, drY, 22, drH);

        // Nền kính màu xanh da trời băng sáng (#a3dcf5)
        twCtx.fillStyle = '#a3dcf5';
        twCtx.fillRect(drX, drY, drW, drH);

        // Các dải phản quang trắng chéo rộng trên mặt kính cửa
        twCtx.save();
        twCtx.beginPath();
        twCtx.rect(drX, drY, drW, drH);
        twCtx.clip();
        twCtx.fillStyle = 'rgba(235, 250, 255, 0.68)';
        [
          [130, 960, 480, 520, 95],
          [260, 1020, 640, 520, 45],
          [490, 1020, 860, 540, 105]
        ].forEach(([x1, y1, x2, y2, w]) => {
          twCtx.beginPath();
          twCtx.moveTo(x1, y1);
          twCtx.lineTo(x2, y2);
          twCtx.lineTo(x2 + w, y2);
          twCtx.lineTo(x1 + w, y1);
          twCtx.closePath();
          twCtx.fill();
        });
        twCtx.restore();

        // Khung cửa chính: 2 đố dọc chia 3 khoang (Khoang trái - Khoang cửa đôi ở giữa có thanh ngang - Khoang phải)
        twCtx.strokeStyle = '#120a06';
        twCtx.lineWidth = 12;
        twCtx.strokeRect(drX, drY, drW, drH);

        const midLeftX = drX + drW * 0.27;
        const midRightX = drX + drW * 0.73;
        const transomY = drY + drH * 0.34;

        // 2 đố dọc chính
        twCtx.beginPath();
        twCtx.moveTo(midLeftX, drY); twCtx.lineTo(midLeftX, drY + drH);
        twCtx.moveTo(midRightX, drY); twCtx.lineTo(midRightX, drY + drH);
        twCtx.stroke();

        // Thanh ngang (Transom) dày màu đen trên 2 cánh cửa giữa + Đố dọc giữa 2 cánh cửa
        twCtx.lineWidth = 18;
        twCtx.beginPath();
        twCtx.moveTo(midLeftX, transomY);
        twCtx.lineTo(midRightX, transomY);
        twCtx.stroke();

        twCtx.lineWidth = 10;
        twCtx.beginPath();
        twCtx.moveTo(512, transomY);
        twCtx.lineTo(512, drY + drH);
        twCtx.stroke();

        // Viền đen bao quanh mặt tiền tháp
        twCtx.strokeStyle = '#120a06';
        twCtx.lineWidth = 14;
        twCtx.strokeRect(7, 7, 1010, 1010);

        const towerTex = new THREE.CanvasTexture(towerCanvas);
        towerTex.anisotropy = 4;
        const towerFrontMat = new THREE.MeshStandardMaterial({ map: towerTex, roughness: 0.36 });

        // Dựng khối tháp trung tâm hơi vát nhẹ (nghiêng mặt tiền nhẹ về sau tạo hiệu ứng hình thang dưới rộng trên thon đúng ảnh gốc)
        const centerTower = new THREE.Mesh(
          new THREE.BoxGeometry(0.64, 0.88, 0.48),
          [mmLightGreyMat, mmLightGreyMat, mmLightGreyMat, mmLightGreyMat, towerFrontMat, mmLightGreyMat]
        );
        centerTower.position.set(0, 0.51, 0.08);
        centerTower.rotation.x = -0.055;
        centerTower.castShadow = true;
        bld.add(centerTower);

        // Hai thanh gờ viền cạnh hình thang bên hông tháp trung tâm để tạo khối rõ nét
        [-0.325, 0.325].forEach((tx, idx) => {
          const edgetrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.88, 0.49), mmWhiteTrimMat);
          edgetrim.position.set(tx, 0.51, 0.08);
          edgetrim.rotation.x = -0.055;
          edgetrim.rotation.z = idx === 0 ? -0.035 : 0.035;
          bld.add(edgetrim);
        });

        // 4. Mái Đỏ Đỉnh Tháp Trung Tâm Vươn Rộng (Mặt trước đỏ gạch #cc3728 có viền sáng cam đỏ, mặt gầm nâu đen đậm #4a150d)
        const towerRoofCap = new THREE.Mesh(
          new THREE.BoxGeometry(0.74, 0.068, 0.56),
          [mmRedMat, mmRedMat, mmRedMat, mmDarkRedUnderMat, mmRedMat, mmRedMat]
        );
        towerRoofCap.position.set(0, 0.975, 0.07);
        towerRoofCap.castShadow = true;

        // Gờ chỉ sáng màu đỏ cam (#e35640) ở mép trên mái đỉnh tháp
        const towerRoofHighlight = new THREE.Mesh(
          new THREE.BoxGeometry(0.745, 0.014, 0.565),
          new THREE.MeshStandardMaterial({ color: 0xe35640, roughness: 0.35 })
        );
        towerRoofHighlight.position.set(0, 1.005, 0.07);

        // Viền đen quanh gầm mái đỉnh tháp
        const towerRoofOutline = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.01, 0.57), mmBlackOutlineMat);
        towerRoofOutline.position.set(0, 0.94, 0.07);

        bld.add(towerRoofCap, towerRoofHighlight, towerRoofOutline);
      } else if (tile.id === 6) {
        // SÂN VẬN ĐỘNG (Sân vận động.jpg): Khán đài VKU tách biệt hoàn toàn với đường chạy & sân thi đấu, không có cây xanh che khuất
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 384;
        const ctx = c.getContext('2d');

        // 1. Nền cỏ xanh khuôn viên sân vận động (#7cb342)
        ctx.fillStyle = '#7cb342';
        ctx.fillRect(0, 0, 512, 384);

        // Lối đi / sân bê tông riêng cho khu khán đài ở phía sau (y: 0..112 -> tách hẳn khỏi đường chạy bắt đầu từ y = 126)
        ctx.fillStyle = '#d1d5db';
        ctx.fillRect(0, 0, 512, 112);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, 108, 512, 4);

        // 2. Đường chạy điền kinh 6 làn màu xanh xám (#3e5368) đặt gọn ở khu vực sân thi đấu phía trước (y: 126..368)
        const trackX = 18, trackY = 126, trackW = 476, trackH = 242, trackR = 108;
        ctx.fillStyle = '#3e5368';
        ctx.beginPath();
        ctx.roundRect(trackX, trackY, trackW, trackH, trackR);
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        for (let lane = 1; lane <= 5; lane++) {
          const inset = lane * 8.5;
          ctx.beginPath();
          ctx.roundRect(
            trackX + inset,
            trackY + inset,
            trackW - inset * 2,
            trackH - inset * 2,
            Math.max(18, trackR - inset)
          );
          ctx.stroke();
        }

        // 3. Mặt sân bóng đá kẻ sọc xanh đậm/nhạt bên trong đường chạy (y: 178..316)
        const pitchX = 88, pitchY = 178, pitchW = 336, pitchH = 138;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(pitchX - 10, pitchY - 6, pitchW + 20, pitchH + 12, 30);
        ctx.fillStyle = '#689f38';
        ctx.fill();
        ctx.clip();

        const numStripes = 10;
        const stripeW = (pitchW + 20) / numStripes;
        for (let s = 0; s < numStripes; s++) {
          ctx.fillStyle = (s % 2 === 0) ? '#7cb342' : '#558b2f';
          ctx.fillRect(pitchX - 10 + s * stripeW, pitchY - 6, stripeW + 1, pitchH + 12);
        }
        ctx.restore();

        // Vạch kẻ sân bóng đá màu trắng sắc nét
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.2;
        ctx.strokeRect(pitchX, pitchY, pitchW, pitchH);
        // Vạch giữa sân & vòng tròn trung tâm
        ctx.beginPath();
        ctx.moveTo(256, pitchY);
        ctx.lineTo(256, pitchY + pitchH);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(256, pitchY + pitchH / 2, 24, 0, Math.PI * 2);
        ctx.stroke();
        // Khu vực 16m50, 5m50 & cung tròn hai bên
        ctx.strokeRect(pitchX, pitchY + 26, 48, pitchH - 52);
        ctx.strokeRect(pitchX, pitchY + 46, 20, pitchH - 92);
        ctx.beginPath();
        ctx.arc(pitchX + 38, pitchY + pitchH / 2, 19, -0.65, 0.65);
        ctx.stroke();

        ctx.strokeRect(pitchX + pitchW - 48, pitchY + 26, 48, pitchH - 52);
        ctx.strokeRect(pitchX + pitchW - 20, pitchY + 46, 20, pitchH - 92);
        ctx.beginPath();
        ctx.arc(pitchX + pitchW - 38, pitchY + pitchH / 2, 19, Math.PI - 0.65, Math.PI + 0.65);
        ctx.stroke();

        const stadTex = new THREE.CanvasTexture(c);
        stadTex.anisotropy = 4;
        const fieldTopMat = new THREE.MeshStandardMaterial({ map: stadTex, roughness: 0.45 });
        const fieldEdgeMat = new THREE.MeshStandardMaterial({ color: 0x689f38, roughness: 0.55 });
        const fieldMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 1.06),
          [fieldEdgeMat, fieldEdgeMat, fieldTopMat, fieldEdgeMat, fieldEdgeMat, fieldEdgeMat]
        );
        fieldMesh.position.set(0, 0.04, 0.0);
        fieldMesh.receiveShadow = true;
        bld.add(fieldMesh);

        // 4. Texture khán đài bậc thang với ghế Xanh - Đỏ - Trắng & chữ VKU 3 màu ở giữa
        const bleacherCanvas = document.createElement('canvas');
        bleacherCanvas.width = 512;
        bleacherCanvas.height = 192;
        const blCtx = bleacherCanvas.getContext('2d');
        blCtx.fillStyle = '#e5e7eb';
        blCtx.fillRect(0, 0, 512, 192);
        // Gờ tường bê tông phía trên khán đài
        blCtx.fillStyle = '#d1d5db';
        blCtx.fillRect(0, 0, 512, 24);
        blCtx.strokeStyle = '#1e293b';
        blCtx.lineWidth = 4;
        blCtx.strokeRect(2, 2, 508, 188);

        for (let r = 0; r < 8; r++) {
          const sy = 28 + r * 18;
          const shift = r * 5;
          // Khối ghế bên trái
          for (let col = 0; col < 10; col++) {
            const sx = 16 + col * 15;
            let seatColor = '#234ea2';
            if (col >= 3 && col <= 4) seatColor = '#f8fafc';
            else if (col >= 5 && col <= 6) seatColor = '#c8322b';
            else if (col === 7) seatColor = '#f8fafc';
            else if (col >= 8) seatColor = '#c8322b';
            blCtx.fillStyle = seatColor;
            blCtx.fillRect(sx + shift * 0.25, sy, 13, 13);
            blCtx.strokeStyle = '#334155';
            blCtx.lineWidth = 1.5;
            blCtx.strokeRect(sx + shift * 0.25, sy, 13, 13);
          }

          // Khối ghế bên phải
          for (let col = 0; col < 9; col++) {
            const sx = 348 + col * 15;
            let seatColor = '#234ea2';
            if (col <= 1) seatColor = '#f8fafc';
            else if (col >= 2 && col <= 3) seatColor = '#c8322b';
            else if (col === 4) seatColor = '#f8fafc';
            else if (col === 5) seatColor = '#c8322b';
            blCtx.fillStyle = seatColor;
            blCtx.fillRect(sx + shift * 0.15, sy, 13, 13);
            blCtx.strokeStyle = '#334155';
            blCtx.lineWidth = 1.5;
            blCtx.strokeRect(sx + shift * 0.15, sy, 13, 13);
          }
        }

        // Logo "VKU" 3 màu nổi bật ở giữa khán đài
        blCtx.font = '900 82px Inter, sans-serif';
        blCtx.textAlign = 'center';
        blCtx.fillStyle = '#c8322b';
        blCtx.fillText('V', 216, 128);
        blCtx.fillStyle = '#eab308';
        blCtx.fillText('K', 262, 128);
        blCtx.fillStyle = '#234ea2';
        blCtx.fillText('U', 310, 128);

        // Nét cong vàng dưới chữ VKU
        blCtx.strokeStyle = '#eab308';
        blCtx.lineWidth = 7;
        blCtx.beginPath();
        blCtx.moveTo(196, 144);
        blCtx.quadraticCurveTo(262, 130, 328, 144);
        blCtx.stroke();

        // Lan can bảo vệ chân khán đài
        blCtx.strokeStyle = '#1e293b';
        blCtx.lineWidth = 3.5;
        blCtx.strokeRect(10, 168, 492, 18);
        for (let rx = 18; rx < 500; rx += 18) {
          blCtx.beginPath(); blCtx.moveTo(rx, 168); blCtx.lineTo(rx, 186); blCtx.stroke();
        }

        // 5. Khối khán đài 3D đặt thẳng hàng, gọn trên dải bê tông phía sau (z ∈ [-0.51, -0.265]), cách hoàn toàn đường chạy (z ≥ -0.182)
        const standGroup = new THREE.Group();
        standGroup.position.set(0, 0.08, -0.375);

        const concreteWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.45 });
        const concreteTanMat = new THREE.MeshStandardMaterial({ color: 0xb5ada2, roughness: 0.55 });

        // Bệ tường thấp chân khán đài (local z: -0.11..+0.11 -> world z: -0.485..-0.265)
        const frontLowWall = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.22), concreteWhiteMat);
        frontLowWall.position.set(0, 0.045, 0.0);
        standGroup.add(frontLowWall);

        // Tường hậu nâng đỡ khán đài (local z: -0.135..-0.075 -> world z: -0.510..-0.450)
        const backHighWall = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.40, 0.06), concreteWhiteMat);
        backHighWall.position.set(0, 0.20, -0.105);
        backHighWall.castShadow = true;
        standGroup.add(backHighWall);

        // Mặt nghiêng khán đài hiển thị dãy ghế & chữ VKU
        const bleacherTex = new THREE.CanvasTexture(bleacherCanvas);
        bleacherTex.anisotropy = 4;
        const bleacherMat = new THREE.MeshStandardMaterial({ map: bleacherTex, roughness: 0.4 });
        const bleacherSlope = new THREE.Mesh(
          new THREE.BoxGeometry(1.14, 0.36, 0.05),
          [concreteTanMat, concreteTanMat, concreteWhiteMat, concreteWhiteMat, bleacherMat, concreteWhiteMat]
        );
        bleacherSlope.position.set(0, 0.22, -0.01);
        bleacherSlope.rotation.x = -0.46;
        bleacherSlope.castShadow = true;
        standGroup.add(bleacherSlope);

        // Dầm nghiêng & trụ bê tông đỡ cân đối hai đầu trái/phải khán đài (không chìa sang sân thi đấu)
        [-0.59, 0.59].forEach(sx => {
          const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.07), concreteTanMat);
          sideBeam.position.set(sx, 0.22, -0.01);
          sideBeam.rotation.x = -0.46;
          const backPillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.40, 0.06), concreteTanMat);
          backPillar.position.set(sx, 0.20, -0.105);
          standGroup.add(sideBeam, backPillar);
        });

        bld.add(standGroup);
      } else if (tile.id === 12) {
        // THƯ VIỆN (Thư viện 2.jpg): Chuẩn bảng màu & chi tiết kiến trúc nội thất Thư viện VKU
        const libOakLightMat = new THREE.MeshStandardMaterial({ color: 0xe39b4b, roughness: 0.38 });
        const libOakMidMat = new THREE.MeshStandardMaterial({ color: 0xc87a28, roughness: 0.42 });
        const libOakDarkMat = new THREE.MeshStandardMaterial({ color: 0x9c5816, roughness: 0.48 });
        const libCreamWallMat = new THREE.MeshStandardMaterial({ color: 0xf5f2e6, roughness: 0.42 });
        const libWhiteBeamMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const libBlueTrimMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.4 });
        const libYellowTrimMat = new THREE.MeshStandardMaterial({ color: 0xd69e2e, roughness: 0.4 });

        // 1. Sàn gạch bóng màu kem ngà (#e8e2d0) có đường mạch gạch lát vuông
        const floorCanvas = document.createElement('canvas');
        floorCanvas.width = 256;
        floorCanvas.height = 256;
        const flCtx = floorCanvas.getContext('2d');
        flCtx.fillStyle = '#e8e2d0';
        flCtx.fillRect(0, 0, 256, 256);
        // Vệt phản sáng nhẹ trên sàn gạch bóng
        const flGrad = flCtx.createLinearGradient(0, 0, 256, 256);
        flGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
        flGrad.addColorStop(0.5, 'rgba(216,180,120,0.12)');
        flGrad.addColorStop(1, 'rgba(255,255,255,0.22)');
        flCtx.fillStyle = flGrad;
        flCtx.fillRect(0, 0, 256, 256);
        flCtx.strokeStyle = '#c4bca6';
        flCtx.lineWidth = 2;
        for (let i = 0; i <= 256; i += 32) {
          flCtx.beginPath(); flCtx.moveTo(i, 0); flCtx.lineTo(i, 256); flCtx.stroke();
          flCtx.beginPath(); flCtx.moveTo(0, i); flCtx.lineTo(256, i); flCtx.stroke();
        }
        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.48, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(floorCanvas), roughness: 0.26 })
        );
        floorMesh.position.y = 0.04;
        floorMesh.receiveShadow = true;
        bld.add(floorMesh);

        // 2. Tường hậu & Tường bên trái màu kem sáng + Dầm trần trắng có viền chỉ Xanh dương & Vàng đặc trưng
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.88, 0.06), libCreamWallMat);
        backWall.position.set(0, 0.48, -0.44);
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.92), libCreamWallMat);
        leftWall.position.set(-0.71, 0.48, -0.01);
        bld.add(backWall, leftWall);

        // Hệ cột trắng & dầm ngang phía trên có đường kẻ viền xanh dương + vàng (đúng góc trên ảnh gốc)
        const topBackBeam = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.12, 0.10), libWhiteBeamMat);
        topBackBeam.position.set(0, 0.88, -0.41);
        const blueStripeBack = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.022, 0.11), libBlueTrimMat);
        blueStripeBack.position.set(0, 0.92, -0.41);
        const yellowStripeBack = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.022, 0.11), libYellowTrimMat);
        yellowStripeBack.position.set(0, 0.84, -0.41);
        bld.add(topBackBeam, blueStripeBack, yellowStripeBack);

        // Cột trắng chia khoang dọc tường sau
        [-0.68, -0.22, 0.24, 0.68].forEach(px => {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.86, 0.09), libWhiteBeamMat);
          pil.position.set(px, 0.47, -0.41);
          bld.add(pil);
        });

        // 3. Hàm tạo texture kệ sách gỗ sồi nhiều ngăn với các gáy sách đủ màu sắc xếp tự nhiên
        function createBookshelfTexture(cols = 4, rows = 4) {
          const bc = document.createElement('canvas');
          bc.width = 256;
          bc.height = 256;
          const bCtx = bc.getContext('2d');
          // Nền hậu tủ gỗ sồi đậm
          bCtx.fillStyle = '#8c4f14';
          bCtx.fillRect(0, 0, 256, 256);

          const spineColors = ['#e53e3e', '#3182ce', '#38a169', '#ecc94b', '#edf2f7', '#dd6b20', '#805ad5', '#2c5282'];
          const cellW = 256 / cols;
          const cellH = 256 / rows;

          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const x0 = c * cellW + 6;
              const y0 = r * cellH + 6;
              const w = cellW - 12;
              const h = cellH - 10;

              // Vẽ từng cuốn sách xếp đứng/nghiêng trong mỗi ô kệ
              let curX = x0 + 2;
              let idx = (r * 7 + c * 3);
              while (curX < x0 + w - 7) {
                const bookW = 5 + ((idx * 5) % 5);
                const bookH = h * (0.68 + ((idx * 3) % 25) / 100);
                bCtx.fillStyle = spineColors[idx % spineColors.length];
                bCtx.fillRect(curX, y0 + (h - bookH), bookW, bookH);
                bCtx.strokeStyle = '#1a202c';
                bCtx.lineWidth = 1.2;
                bCtx.strokeRect(curX, y0 + (h - bookH), bookW, bookH);
                curX += bookW + 1.5;
                idx++;
              }
            }
          }

          // Khung đợt kệ gỗ sồi vàng cam
          bCtx.strokeStyle = '#d98a36';
          bCtx.lineWidth = 8;
          bCtx.strokeRect(2, 2, 252, 252);
          for (let r = 1; r < rows; r++) {
            bCtx.beginPath(); bCtx.moveTo(0, r * cellH); bCtx.lineTo(256, r * cellH); bCtx.stroke();
          }
          for (let c = 1; c < cols; c++) {
            bCtx.beginPath(); bCtx.moveTo(c * cellW, 0); bCtx.lineTo(c * cellW, 256); bCtx.stroke();
          }
          return new THREE.CanvasTexture(bc);
        }

        const shelfTexMat = new THREE.MeshStandardMaterial({ map: createBookshelfTexture(5, 4), roughness: 0.42 });

        // Dãy tủ sách gỗ áp tường sau (3 khoang giữa các cột trắng)
        [-0.45, 0.01, 0.46].forEach(sx => {
          const wallShelf = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, 0.62, 0.11),
            [libOakMidMat, libOakMidMat, libOakLightMat, libOakMidMat, shelfTexMat, libOakMidMat]
          );
          wallShelf.position.set(sx, 0.39, -0.36);
          wallShelf.castShadow = true;
          bld.add(wallShelf);
        });

        // Dãy tủ sách gỗ áp dọc tường bên trái
        const leftWallShelf = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.60, 0.72),
          [shelfTexMat, libOakMidMat, libOakLightMat, libOakMidMat, libOakMidMat, libOakMidMat]
        );
        leftWallShelf.position.set(-0.62, 0.38, 0.02);
        leftWallShelf.castShadow = true;
        bld.add(leftWallShelf);

        // 4. Trụ Tháp Sách Tròn Trung Tâm 4 Tầng + Mũ Chóp Tròn Loe Rộng Áp Trần (Điểm nhấn biểu tượng của Thư viện VKU)
        const towerX = 0.04;
        const towerZ = -0.06;

        // Thân trụ gỗ trung tâm
        const towerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.76, 28), libOakDarkMat);
        towerCore.position.set(towerX, 0.44, towerZ);
        towerCore.castShadow = true;
        bld.add(towerCore);

        // Mũ chóp gỗ loe rộng kiểu phễu ở đỉnh trụ sách tròn (khớp chính xác với ảnh gốc Thư viện 2.jpg)
        const towerFlareCap = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.18, 0.14, 28), libOakLightMat);
        towerFlareCap.position.set(towerX, 0.85, towerZ);
        const towerTopRim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.31, 0.035, 28), libOakMidMat);
        towerTopRim.position.set(towerX, 0.93, towerZ);
        bld.add(towerFlareCap, towerTopRim);

        // 4 tầng mâm kệ tròn xoay quanh trụ + các dải sách nhiều màu xếp vòng quanh
        const ringBookTex = createBookshelfTexture(8, 1);
        const ringBookMat = new THREE.MeshStandardMaterial({ map: ringBookTex, roughness: 0.4 });

        [0.12, 0.29, 0.46, 0.63].forEach((ry, idx) => {
          // Mâm gỗ tròn đỡ sách
          const shelfDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.032, 28), libOakLightMat);
          shelfDisc.position.set(towerX, ry, towerZ);
          shelfDisc.castShadow = true;
          // Viền gờ gỗ sồi đậm quanh mâm
          const discRim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.014, 10, 28), libOakMidMat);
          discRim.rotation.x = Math.PI / 2;
          discRim.position.set(towerX, ry, towerZ);

          // Vòng sách nhiều màu đặt trên mâm kệ
          const booksCylinder = new THREE.Mesh(
            new THREE.CylinderGeometry(0.235, 0.235, 0.115, 24),
            [ringBookMat, libOakMidMat, libOakMidMat]
          );
          booksCylinder.position.set(towerX, ry + 0.074, towerZ);
          booksCylinder.rotation.y = idx * 0.8;

          bld.add(shelfDisc, discRim, booksCylinder);
        });

        // 5. Ba Dãy Bàn Đọc Sách Gỗ Sồi Sáng Ở Tiền Cảnh (Có vách ngăn trắng ở giữa mặt bàn & ghế gỗ hai bên)
        function createReadingTableUnit(tx, tz, rotY = 0) {
          const tblGrp = new THREE.Group();
          tblGrp.position.set(tx, 0.08, tz);
          tblGrp.rotation.y = rotY;

          // Mặt bàn gỗ sồi vàng sáng
          const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.24), libOakLightMat);
          topPlate.position.y = 0.16;
          topPlate.castShadow = true;

          // Vách ngăn trắng chạy dọc chính giữa bàn (đúng chi tiết bàn tự học trong ảnh)
          const whiteDivider = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.024), libWhiteBeamMat);
          whiteDivider.position.set(0, 0.195, 0);

          // 2 chân bàn tấm gỗ hai đầu
          [-0.14, 0.14].forEach(lx => {
            const legPanel = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.15, 0.22), libOakMidMat);
            legPanel.position.set(lx, 0.08, 0);
            tblGrp.add(legPanel);
          });

          // Ghế gỗ sồi đặt hai bên bàn
          [-0.14, 0.14].forEach(cz => {
            [-0.08, 0.08].forEach(cx => {
              const stool = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.08), libOakDarkMat);
              stool.position.set(cx, 0.045, cz);
              tblGrp.add(stool);
            });
          });

          tblGrp.add(topPlate, whiteDivider);
          bld.add(tblGrp);
        }

        // Bố trí 3 cụm bàn đọc sách ở phía trước & hai bên trụ sách tròn khớp bố cục góc chụp Thư viện 2.jpg
        createReadingTableUnit(-0.34, 0.25, 0.08);
        createReadingTableUnit(0.12, 0.29, -0.05);
        createReadingTableUnit(0.49, 0.12, -0.18);
      } else if (tile.id === 21) {
        // SÂN PICKLEBALL (Sân pickleball.jpg): Green surround, blue service boxes + orange kitchen zone + low pickleball net & back fence (no characters)
        const c = document.createElement('canvas');
        c.width = 256; c.height = 160;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(0, 0, 256, 160);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(22, 20, 74, 120);
        ctx.fillRect(160, 20, 74, 120);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(96, 20, 64, 120);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(22, 20, 212, 120);
        ctx.beginPath();
        ctx.moveTo(96, 20); ctx.lineTo(96, 140);
        ctx.moveTo(160, 20); ctx.lineTo(160, 140);
        ctx.moveTo(22, 80); ctx.lineTo(96, 80);
        ctx.moveTo(160, 80); ctx.lineTo(234, 80);
        ctx.stroke();
        const pkTex = new THREE.CanvasTexture(c);

        const courtMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.42, 0.10, 0.92),
          new THREE.MeshStandardMaterial({ map: pkTex, roughness: 0.4 })
        );
        courtMesh.position.y = 0.05;
        bld.add(courtMesh);

        const postMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
        [-0.40, 0.40].forEach(pz => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.36, 12), postMat);
          post.position.set(0, 0.22, pz);
          bld.add(post);
        });
        const net = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.22, 0.80),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, transparent: true, opacity: 0.82 })
        );
        net.position.set(0, 0.20, 0);
        const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.80), whiteMat);
        topBand.position.set(0, 0.32, 0);
        bld.add(net, topBand);

        const fenceMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, transparent: true, opacity: 0.45 });
        const backFence = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.62, 0.03), fenceMat);
        backFence.position.set(0, 0.36, -0.43);
        bld.add(backFence);
        [-0.66, 0, 0.66].forEach(fx => {
          const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.65, 8), whiteMat);
          fPost.position.set(fx, 0.36, -0.43);
          bld.add(fPost);
        });
      } else if (tile.id === 23) {
        // SÂN CẦU LÔNG (Sân cầu lông.jpg): Chuẩn bảng màu thảm xanh lá, sân xanh dương 2 sắc độ, 4 trụ lưới đen có bánh tạ tròn, tường chắn xanh navy & khán đài 6 bậc trắng xám
        const bmPostBlackMat = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.38, metalness: 0.25 });
        const bmWeightGreyMat = new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.35, metalness: 0.35 });
        const bmWhiteTapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
        const bmNavyWallMat = new THREE.MeshStandardMaterial({ color: 0x283b66, roughness: 0.45 });
        const bmBleacherTopMat = new THREE.MeshStandardMaterial({ color: 0xe5e9ed, roughness: 0.38 });
        const bmBleacherRiserMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.45 });
        const bmBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x0f1215, roughness: 0.5 });

        // 1. Mặt sàn thảm nhà thi đấu (Xanh lá tiêu chuẩn #198744 + dải bóng đổ xanh đậm #0f6132 sát khán đài + 2 sân chính ở giữa & 4 góc sân phụ hai bên)
        const floorCanvas = document.createElement('canvas');
        floorCanvas.width = 1024;
        floorCanvas.height = 640;
        const fCtx = floorCanvas.getContext('2d');

        // Nền thảm xanh lá tiêu chuẩn (#198744)
        fCtx.fillStyle = '#198744';
        fCtx.fillRect(0, 0, 1024, 640);

        // Dải thảm xanh đậm (#0f6132) sát chân tường khán đài phía sau
        const backGrad = fCtx.createLinearGradient(0, 0, 0, 95);
        backGrad.addColorStop(0, '#0c5229');
        backGrad.addColorStop(0.7, '#136e38');
        backGrad.addColorStop(1, '#198744');
        fCtx.fillStyle = backGrad;
        fCtx.fillRect(0, 0, 1024, 95);

        // Hàm vẽ 1 sân cầu lông tiêu chuẩn (4 ô ngoài màu xanh dương đậm #1363ab, 2 ô giữa gần lưới màu xanh da trời sáng #4695d6, vạch kẻ trắng)
        function drawBadmintonCourt(x, y, w, h) {
          const leftBoxW = w * 0.34;
          const midBoxW = w * 0.32;
          const rightBoxW = w - leftBoxW - midBoxW;

          // 2 vùng trái & phải màu xanh dương đậm (#1363ab)
          fCtx.fillStyle = '#1363ab';
          fCtx.fillRect(x, y, leftBoxW, h);
          fCtx.fillRect(x + leftBoxW + midBoxW, y, rightBoxW, h);

          // Vùng giữa dưới lưới màu xanh da trời nhạt (#4695d6)
          fCtx.fillStyle = '#4695d6';
          fCtx.fillRect(x + leftBoxW, y, midBoxW, h);

          // Hệ thống vạch kẻ sân màu trắng sắc nét
          fCtx.strokeStyle = '#f8fafc';
          fCtx.lineWidth = 7;
          fCtx.strokeRect(x, y, w, h);

          // 2 vạch giao cầu ngắn (chia vùng xanh đậm và xanh nhạt)
          fCtx.beginPath();
          fCtx.moveTo(x + leftBoxW, y);
          fCtx.lineTo(x + leftBoxW, y + h);
          fCtx.moveTo(x + leftBoxW + midBoxW, y);
          fCtx.lineTo(x + leftBoxW + midBoxW, y + h);

          // Vạch chia đôi ô giao cầu trái & phải (chỉ kẻ trong vùng xanh đậm như đúng ảnh gốc)
          fCtx.moveTo(x, y + h / 2);
          fCtx.lineTo(x + leftBoxW, y + h / 2);
          fCtx.moveTo(x + leftBoxW + midBoxW, y + h / 2);
          fCtx.lineTo(x + w, y + h / 2);
          fCtx.stroke();
        }

        // --- 2 Sân Chính Ở Trung Tâm (Sân sau & Sân trước) ---
        drawBadmintonCourt(272, 86, 480, 184);
        drawBadmintonCourt(182, 336, 660, 244);

        // --- 4 Phần Sân Phụ Lấp Ló Ở Mép Trái & Mép Phải (Tạo đúng bố cục toàn cảnh nhà thi đấu trong ảnh gốc) ---
        drawBadmintonCourt(-235, 86, 440, 184);
        drawBadmintonCourt(819,  86, 440, 184);
        drawBadmintonCourt(-390, 336, 480, 244);
        drawBadmintonCourt(934,  336, 480, 244);

        const courtTex = new THREE.CanvasTexture(floorCanvas);
        courtTex.anisotropy = 4;
        const courtMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.42 })
        );
        courtMesh.position.set(0, 0.04, 0.04);
        courtMesh.receiveShadow = true;
        bld.add(courtMesh);

        // 2. Hệ 4 Trụ Lưới Cầu Lông Chân Đế Chữ T Màu Đen + Quả Tạ Tròn Giữa Thân Trụ + 2 Tấm Lưới Căng Dọc Trục Giữa (x = 0)
        // Trong ảnh gốc: 2 sân nối tiếp nhau dọc theo đường giữa, sử dụng 4 trụ đen có bánh tạ tròn và chân đế ngang màu đen
        function createBadmintonPost(pz, postH, baseW, ballR) {
          const pGrp = new THREE.Group();
          pGrp.position.set(0, 0.08, pz);

          // Thanh đế ngang màu đen nằm trên mặt sân
          const baseBar = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.018, 0.032), bmPostBlackMat);
          baseBar.position.y = 0.009;
          const baseTopHighlight = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.92, 0.005, 0.024), bmWeightGreyMat);
          baseTopHighlight.position.y = 0.019;

          // Thân trụ dưới màu đen
          const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, postH * 0.45, 12), bmPostBlackMat);
          lowerShaft.position.y = postH * 0.225;

          // Quả tạ / bánh xe đối trọng hình cầu màu đen xám ở lưng chừng trụ (đặc trưng nổi bật trong ảnh Sân cầu lông.jpg)
          const weightBall = new THREE.Mesh(new THREE.SphereGeometry(ballR, 14, 14), bmPostBlackMat);
          weightBall.position.y = postH * 0.44;
          const weightGlint = new THREE.Mesh(new THREE.SphereGeometry(ballR * 0.45, 10, 10), bmWeightGreyMat);
          weightGlint.position.set(-ballR * 0.35, postH * 0.46, ballR * 0.6);

          // Thân ống trên màu trắng bạc/xám sáng
          const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, postH * 0.56, 12), bmWhiteTapeMat);
          upperShaft.position.y = postH * 0.72;

          pGrp.add(baseBar, baseTopHighlight, lowerShaft, weightBall, weightGlint, upperShaft);
          bld.add(pGrp);
        }

        // 4 trụ lưới xếp thẳng hàng từ tiền cảnh ra hậu cảnh (2 trụ cho sân trước, 2 trụ cho sân sau)
        createBadmintonPost(0.45,  0.34, 0.14, 0.026);
        createBadmintonPost(0.05,  0.32, 0.11, 0.022);
        createBadmintonPost(-0.04, 0.30, 0.10, 0.020);
        createBadmintonPost(-0.31, 0.28, 0.08, 0.018);

        // Tạo texture lưới mắt cáo màu đen mảnh có viền băng trắng trên đỉnh
        const netCanvas = document.createElement('canvas');
        netCanvas.width = 256;
        netCanvas.height = 128;
        const nCtx = netCanvas.getContext('2d');
        nCtx.clearRect(0, 0, 256, 128);
        // Nền lưới đen trong mờ
        nCtx.fillStyle = 'rgba(20, 24, 30, 0.55)';
        nCtx.fillRect(0, 18, 256, 110);
        // Mắt lưới đan vuông
        nCtx.strokeStyle = 'rgba(15, 18, 22, 0.85)';
        nCtx.lineWidth = 2;
        for (let x = 0; x <= 256; x += 8) {
          nCtx.beginPath(); nCtx.moveTo(x, 18); nCtx.lineTo(x, 128); nCtx.stroke();
        }
        for (let y = 18; y <= 128; y += 8) {
          nCtx.beginPath(); nCtx.moveTo(0, y); nCtx.lineTo(256, y); nCtx.stroke();
        }
        // Băng viền trắng (White Top Tape) trên mép lưới
        nCtx.fillStyle = '#ffffff';
        nCtx.fillRect(0, 0, 256, 18);
        nCtx.strokeStyle = '#0f172a';
        nCtx.lineWidth = 3;
        nCtx.strokeRect(0, 0, 256, 18);

        const netMat = new THREE.MeshBasicMaterial({
          map: new THREE.CanvasTexture(netCanvas),
          transparent: true,
          side: THREE.DoubleSide
        });

        // Tấm lưới sân trước (nối trụ z = 0.45 tới z = 0.05) & Tấm lưới sân sau (nối trụ z = -0.04 tới z = -0.31)
        const frontNet = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.16), netMat);
        frontNet.rotation.y = Math.PI / 2;
        frontNet.position.set(0, 0.33, 0.25);

        const backNet = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.14), netMat);
        backNet.rotation.y = Math.PI / 2;
        backNet.position.set(0, 0.29, -0.175);
        bld.add(frontNet, backNet);

        // 3. Khán Đài 6 Bậc Phía Sau:
        // - Chân tường chắn thấp màu Xanh Tím Than Đậm (#283b66) có viền đen trên & dưới
        // - 6 bậc khán đài bê tông màu Trắng Xám (#e5e9ed mặt ngang / #9aa2ab mặt dựng)
        // - 2 rãnh lối đi bậc thang màu đen chia khán đài thành 3 khoang (Trái - Giữa - Phải) đúng như ảnh gốc
        const bleacherGroup = new THREE.Group();
        bleacherGroup.position.set(0, 0.08, -0.35);

        // Tường chắn thấp màu xanh tím than đậm (#283b66) chạy ngang phía trước khán đài
        const navyBarrierWall = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.075, 0.04), bmNavyWallMat);
        navyBarrierWall.position.set(0, 0.038, 0.05);
        const navyTopLine = new THREE.Mesh(new THREE.BoxGeometry(1.525, 0.008, 0.045), bmBlackLineMat);
        navyTopLine.position.set(0, 0.076, 0.05);
        const navyBotLine = new THREE.Mesh(new THREE.BoxGeometry(1.525, 0.008, 0.045), bmBlackLineMat);
        navyBotLine.position.set(0, 0.004, 0.05);
        bleacherGroup.add(navyBarrierWall, navyTopLine, navyBotLine);

        // 6 Bậc khán đài xếp giật cấp lên cao về phía sau
        const numTiers = 6;
        const tierStepH = 0.046;
        const tierStepD = 0.032;

        for (let t = 0; t < numTiers; t++) {
          const ty = 0.078 + t * tierStepH;
          const tz = 0.025 - t * tierStepD;

          // Mặt dựng đứng của bậc (màu xám trung tính #9aa2ab)
          const riser = new THREE.Mesh(new THREE.BoxGeometry(1.52, tierStepH * 0.52, 0.028), bmBleacherRiserMat);
          riser.position.set(0, ty + tierStepH * 0.26, tz);

          // Mặt ngồi ngang của bậc (màu trắng sáng #e5e9ed)
          const tread = new THREE.Mesh(new THREE.BoxGeometry(1.52, tierStepH * 0.48, 0.034), bmBleacherTopMat);
          tread.position.set(0, ty + tierStepH * 0.76, tz - 0.003);
          tread.castShadow = true;

          // Đường kẻ chỉ đen sắc nét giữa các tầng bậc
          const blackEdge = new THREE.Mesh(new THREE.BoxGeometry(1.524, 0.006, 0.036), bmBlackLineMat);
          blackEdge.position.set(0, ty + tierStepH, tz - 0.003);

          bleacherGroup.add(riser, tread, blackEdge);

          // 2 đường rãnh phân khoang bậc thang màu đen (hơi chéo hội tụ lên trên giống hệt 2 đường chéo đen chia 3 khoang khán đài trong ảnh)
          const aisleOffset = 0.38 - t * 0.012;
          [-aisleOffset, aisleOffset].forEach(ax => {
            const notch = new THREE.Mesh(new THREE.BoxGeometry(0.016, tierStepH + 0.008, 0.040), bmBlackLineMat);
            notch.position.set(ax, ty + tierStepH * 0.5, tz);
            bleacherGroup.add(notch);
          });
        }

        // Tường hậu đỡ phía sau khối khán đài
        const totalBleacherH = 0.078 + numTiers * tierStepH;
        const backSupportBox = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, totalBleacherH, 0.04),
          bmBleacherRiserMat
        );
        backSupportBox.position.set(0, totalBleacherH / 2, 0.025 - numTiers * tierStepD);
        bleacherGroup.add(backSupportBox);

        bld.add(bleacherGroup);
      } else if (tile.id === 28) {
        // VIỆN eSTI (Viện eSTI.jpg): Chuẩn bảng màu & kiến trúc từ ảnh gốc
        const estiWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const estiSoffitGreyMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.48 });
        const estiDarkBaseMat = new THREE.MeshStandardMaterial({ color: 0x6c757d, roughness: 0.52 });
        const estiStepBrownMat = new THREE.MeshStandardMaterial({ color: 0x8c3b2b, roughness: 0.5 });
        const estiBlueMat = new THREE.MeshStandardMaterial({ color: 0x00529b, roughness: 0.4 });
        const estiDarkNavyMat = new THREE.MeshStandardMaterial({ color: 0x0a2259, roughness: 0.42 });
        const estiYellowMat = new THREE.MeshStandardMaterial({ color: 0xf5b800, roughness: 0.38 });
        const estiMintRoofMat = new THREE.MeshStandardMaterial({ color: 0x76c4ba, roughness: 0.36 });
        const estiBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.5 });

        // 1. Sân gạch cam đất (#d96b38 - #c85a28) lát phối cảnh + 2 dải đường kẻ xám trắng hội tụ vào bậc thềm
        const plazaCanvas = document.createElement('canvas');
        plazaCanvas.width = 512;
        plazaCanvas.height = 256;
        const pzCtx = plazaCanvas.getContext('2d');
        pzCtx.fillStyle = '#d46531';
        pzCtx.fillRect(0, 0, 512, 256);

        // Các hàng gạch cam đất xen kẽ sắc độ ấm đúng như tiền cảnh ảnh gốc
        const rowY = [0, 32, 68, 110, 162, 256];
        const brickShades = ['#c45122', '#d96b38', '#cf5c28', '#e07a42'];
        for (let r = 0; r < rowY.length - 1; r++) {
          const y0 = rowY[r], y1 = rowY[r + 1];
          const cols = 6;
          for (let c = 0; c < cols; c++) {
            pzCtx.fillStyle = brickShades[(r + c) % brickShades.length];
            pzCtx.fillRect((c * 512) / cols, y0, 512 / cols + 1, y1 - y0);
          }
        }

        // Lưới mạch gạch đen hội tụ theo phối cảnh
        pzCtx.strokeStyle = '#180c06';
        pzCtx.lineWidth = 3.5;
        rowY.forEach(y => {
          pzCtx.beginPath(); pzCtx.moveTo(0, y); pzCtx.lineTo(512, y); pzCtx.stroke();
        });
        for (let c = 0; c <= 6; c++) {
          const topX = 110 + (c / 6) * 292;
          const botX = -40 + (c / 6) * 592;
          pzCtx.beginPath(); pzCtx.moveTo(topX, 0); pzCtx.lineTo(botX, 256); pzCtx.stroke();
        }

        // 2 dải đường viền màu xám trắng (#d0d5dd) chéo từ chân bậc tam cấp ra tiền cảnh
        pzCtx.fillStyle = '#d0d5dd';
        pzCtx.strokeStyle = '#180c06';
        pzCtx.lineWidth = 3.5;
        // Dải trái
        pzCtx.beginPath();
        pzCtx.moveTo(156, 0); pzCtx.lineTo(176, 0); pzCtx.lineTo(38, 256); pzCtx.lineTo(6, 256);
        pzCtx.closePath(); pzCtx.fill(); pzCtx.stroke();
        // Dải phải
        pzCtx.beginPath();
        pzCtx.moveTo(336, 0); pzCtx.lineTo(356, 0); pzCtx.lineTo(506, 256); pzCtx.lineTo(474, 256);
        pzCtx.closePath(); pzCtx.fill(); pzCtx.stroke();

        const plazaMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(plazaCanvas), roughness: 0.48 })
        );
        plazaMesh.position.y = 0.04;
        plazaMesh.receiveShadow = true;
        bld.add(plazaMesh);

        // 2. Bệ đá xám đậm (#6c757d) hai bên chân tòa nhà & Bậc tam cấp nâu đỏ (#8c3b2b) ở chính giữa
        [-0.36, 0.36].forEach(bx => {
          const pedestalBlock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.56), estiDarkBaseMat);
          pedestalBlock.position.set(bx, 0.105, 0.04);
          bld.add(pedestalBlock);
        });
        for (let st = 0; st < 3; st++) {
          const stepBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.018, 0.08 - st * 0.02),
            estiStepBrownMat
          );
          stepBar.position.set(0, 0.088 + st * 0.018, 0.30 - st * 0.015);
          bld.add(stepBar);
        }

        // 3. Khối thân chính 2 tầng với Texture Mặt Tiền cực nét chuẩn từng ô màu trong Viện eSTI.jpg
        const facadeCanvas = document.createElement('canvas');
        facadeCanvas.width = 512;
        facadeCanvas.height = 512;
        const fCtx = facadeCanvas.getContext('2d');

        // Nền trắng toàn mặt tiền
        fCtx.fillStyle = '#ffffff';
        fCtx.fillRect(0, 0, 512, 512);

        // --- PHẦN TẦNG 2 (y: 0 -> 300) ---
        // Hai mảng tường cánh bên Tầng 2 màu xanh dương đậm (#00529b)
        fCtx.fillStyle = '#00529b';
        fCtx.fillRect(0, 0, 68, 300);
        fCtx.fillRect(444, 0, 68, 300);

        // Dải màu trên cùng Tầng 2 (y: 0 -> 110) đúng thứ tự đối xứng:
        // [Xanh dương 0..68] [Đỏ 68..126] [Vàng 126..148] [Xanh dương 148..176] [Trắng giữa 176..336] [Xanh dương 336..364] [Vàng 364..386] [Đỏ 386..444] [Xanh dương 444..512]
        const topBands = [
          [0, 68, '#00529b'],
          [68, 58, '#e31e24'],
          [126, 22, '#ffd100'],
          [148, 28, '#00529b'],
          [176, 160, '#ffffff'],
          [336, 28, '#00529b'],
          [364, 22, '#ffd100'],
          [386, 58, '#e31e24'],
          [444, 68, '#00529b']
        ];
        topBands.forEach(([bx, bw, col]) => {
          fCtx.fillStyle = col;
          fCtx.fillRect(bx, 0, bw, 110);
          fCtx.strokeStyle = '#111317';
          fCtx.lineWidth = 3;
          fCtx.strokeRect(bx, 0, bw, 110);
        });

        // Hệ 8 ô cửa sổ kính xanh da trời sáng (#7cc9f0) ở Tầng 2 (y: 112 -> 286), chia bởi 2 trụ xanh dương đậm (#00529b)
        fCtx.fillStyle = '#e2e8f0';
        fCtx.fillRect(52, 110, 408, 178);
        fCtx.strokeStyle = '#111317';
        fCtx.lineWidth = 3.5;
        fCtx.strokeRect(52, 110, 408, 178);

        // 2 đố dọc màu xanh dương đậm (#00529b) chia cụm cửa sổ tầng 2 thành (2 ô trái - 4 ô giữa - 2 ô phải)
        fCtx.fillStyle = '#00529b';
        fCtx.fillRect(148, 110, 26, 178);
        fCtx.strokeRect(148, 110, 26, 178);
        fCtx.fillRect(338, 110, 26, 178);
        fCtx.strokeRect(338, 110, 26, 178);

        const win2Cols = [
          [56, 42], [102, 42],
          [178, 36], [218, 36], [258, 36], [298, 36],
          [368, 42], [414, 42]
        ];
        win2Cols.forEach(([wx, ww]) => {
          // Ô kính trên (cao) & Ô kính dưới (thấp) màu xanh sáng #7cc9f0 có vệt phản quang trắng chéo
          [[116, 112], [234, 48]].forEach(([wy, wh]) => {
            fCtx.fillStyle = '#79c6ec';
            fCtx.fillRect(wx, wy, ww, wh);
            // Vệt phản quang trắng chéo
            fCtx.fillStyle = 'rgba(255, 255, 255, 0.48)';
            fCtx.beginPath();
            fCtx.moveTo(wx + 4, wy + wh);
            fCtx.lineTo(wx + ww - 6, wy);
            fCtx.lineTo(wx + ww, wy);
            fCtx.lineTo(wx + 14, wy + wh);
            fCtx.closePath();
            fCtx.fill();
            fCtx.strokeStyle = '#1e293b';
            fCtx.lineWidth = 2.5;
            fCtx.strokeRect(wx, wy, ww, wh);
          });
        });

        // Đường kẻ ngang phân tầng (y = 300)
        fCtx.strokeStyle = '#111317';
        fCtx.lineWidth = 4;
        fCtx.beginPath(); fCtx.moveTo(0, 300); fCtx.lineTo(512, 300); fCtx.stroke();

        // --- PHẦN TẦNG 1 (y: 300 -> 512) ---
        // Hai mảng tường bên Tầng 1 màu Trắng (#ffffff) + 2 khung cửa kính đứng màu xám xanh đậm (#4c6b78) ở 2 bên ngoài cột vàng
        [[52, 326, 52, 184], [408, 326, 52, 184]].forEach(([sx, sy, sw, sh]) => {
          fCtx.fillStyle = '#4c6b78';
          fCtx.fillRect(sx, sy, sw, sh);
          fCtx.strokeStyle = '#111317';
          fCtx.lineWidth = 3.5;
          fCtx.strokeRect(sx, sy, sw, sh);
          fCtx.beginPath();
          fCtx.moveTo(sx, sy + 52); fCtx.lineTo(sx + sw, sy + 52);
          fCtx.moveTo(sx, sy + 115); fCtx.lineTo(sx + sw, sy + 115);
          fCtx.stroke();
        });

        // 2 Cột Vàng (#f5b800) hai bên sảnh tầng 1
        fCtx.fillStyle = '#f5b800';
        fCtx.fillRect(104, 326, 20, 184);
        fCtx.strokeRect(104, 326, 20, 184);
        fCtx.fillRect(388, 326, 20, 184);
        fCtx.strokeRect(388, 326, 20, 184);

        // Trụ giữa sảnh màu Xanh Navy Đậm (#082567)
        fCtx.fillStyle = '#082567';
        fCtx.fillRect(244, 326, 24, 184);
        fCtx.strokeRect(244, 326, 24, 184);

        // Hệ cửa kính chính Tầng 1 (2 cụm cửa đôi bên trái và bên phải trụ navy giữa, màu xám xanh #4c6b78 + tay nắm cửa)
        [[124, 336, 120, 174], [268, 336, 120, 174]].forEach(([dx, dy, dw, dh]) => {
          fCtx.fillStyle = '#4c6b78';
          fCtx.fillRect(dx, dy, dw, dh);
          fCtx.strokeStyle = '#111317';
          fCtx.lineWidth = 3.5;
          fCtx.strokeRect(dx, dy, dw, dh);
          // Đố ngang & đố dọc chia 3 ô cửa
          fCtx.beginPath();
          fCtx.moveTo(dx, dy + 42); fCtx.lineTo(dx + dw, dy + 42);
          fCtx.moveTo(dx + dw / 3, dy); fCtx.lineTo(dx + dw / 3, dy + dh);
          fCtx.moveTo(dx + (dw * 2) / 3, dy); fCtx.lineTo(dx + (dw * 2) / 3, dy + dh);
          fCtx.stroke();
          // Tay nắm cửa màu trắng bạc
          fCtx.fillStyle = '#e2e8f0';
          fCtx.fillRect(dx + dw / 3 - 6, dy + 96, 3, 22);
          fCtx.fillRect(dx + dw / 3 + 3, dy + 96, 3, 22);
        });

        const facadeTex = new THREE.CanvasTexture(facadeCanvas);
        facadeTex.anisotropy = 4;
        const facadeFrontMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.38 });

        // Tạo texture cho 2 mặt hông tòa nhà (Tầng 2 xanh dương đậm #00529b, Tầng 1 trắng #ffffff)
        const sideCanvas = document.createElement('canvas');
        sideCanvas.width = 256;
        sideCanvas.height = 512;
        const sCtx = sideCanvas.getContext('2d');
        sCtx.fillStyle = '#00529b';
        sCtx.fillRect(0, 0, 256, 300);
        sCtx.fillStyle = '#ffffff';
        sCtx.fillRect(0, 300, 256, 212);
        sCtx.strokeStyle = '#111317';
        sCtx.lineWidth = 6;
        sCtx.strokeRect(3, 3, 250, 506);
        sCtx.beginPath(); sCtx.moveTo(0, 300); sCtx.lineTo(256, 300); sCtx.stroke();
        const sideBodyMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(sideCanvas), roughness: 0.42 });

        const mainBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.94, 0.72, 0.56),
          [sideBodyMat, sideBodyMat, estiWhiteMat, estiWhiteMat, facadeFrontMat, sideBodyMat]
        );
        mainBody.position.set(0, 0.44, 0.0);
        mainBody.castShadow = true;
        bld.add(mainBody);

        // 4. Cột nổi 3D ở Sảnh Tầng 1 (2 Cột Vàng hai bên + 1 Trụ Xanh Navy Đậm ở giữa) & Mái Đón Ban Công Tầng 2
        [-0.275, 0.275].forEach(cx => {
          const yCol = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.28, 0.05), estiYellowMat);
          yCol.position.set(cx, 0.23, 0.285);
          bld.add(yCol);
        });
        const centerNavyCol = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.28, 0.05), estiDarkNavyMat);
        centerNavyCol.position.set(0, 0.23, 0.285);
        bld.add(centerNavyCol);

        // Mái đón sảnh (Canopy) màu trắng vươn ra giữa tầng 1 và tầng 2, có gầm xám (#9aa3ad)
        const canopySlab = new THREE.Mesh(
          new THREE.BoxGeometry(0.64, 0.055, 0.16),
          [estiWhiteMat, estiWhiteMat, estiWhiteMat, estiSoffitGreyMat, estiWhiteMat, estiWhiteMat]
        );
        canopySlab.position.set(0, 0.39, 0.33);
        canopySlab.castShadow = true;
        bld.add(canopySlab);

        // Lan can ban công màu trắng kem phía trên mái đón sảnh
        const railTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.016, 0.016), estiWhiteMat);
        railTopBar.position.set(0, 0.455, 0.38);
        const railMidBar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.012, 0.014), estiWhiteMat);
        railMidBar.position.set(0, 0.435, 0.38);
        bld.add(railTopBar, railMidBar);
        [-0.28, -0.14, 0, 0.14, 0.28].forEach(rx => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.045, 0.016), estiWhiteMat);
          post.position.set(rx, 0.435, 0.38);
          bld.add(post);
        });

        // 5. Phần Cổ Mái (Clerestory Recessed Neck): Nền xám xanh đậm (#4c6b78) + 2 bệ góc trắng + 4 trụ đỡ mái màu trắng
        const neckCore = new THREE.Mesh(
          new THREE.BoxGeometry(0.84, 0.10, 0.48),
          new THREE.MeshStandardMaterial({ color: 0x4c6b78, roughness: 0.45 })
        );
        neckCore.position.set(0, 0.84, 0.0);
        bld.add(neckCore);

        // 2 hộp vai trắng ở 2 góc trên cùng của mặt tiền (khớp đúng chi tiết góc mái trong ảnh)
        [-0.41, 0.41].forEach(sx => {
          const shoulderBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.56), estiWhiteMat);
          shoulderBox.position.set(sx, 0.81, 0.02);
          bld.add(shoulderBox);
        });

        // 4 trụ ngắn màu trắng đỡ dưới gầm diềm mái
        [-0.38, -0.13, 0.13, 0.38].forEach(px => {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.09, 0.05), estiWhiteMat);
          strut.position.set(px, 0.845, 0.26);
          bld.add(strut);
        });

        // 6. Diềm Mái Trắng Vươn Rộng (Overhanging White Fascia + Grey Soffit) & Mái Chóp Xanh Ngọc Mint (#76c4ba)
        const eavesBox = new THREE.Mesh(
          new THREE.BoxGeometry(1.16, 0.058, 0.76),
          [estiWhiteMat, estiWhiteMat, estiWhiteMat, estiSoffitGreyMat, estiWhiteMat, estiWhiteMat]
        );
        eavesBox.position.set(0, 0.91, 0.02);
        eavesBox.castShadow = true;
        bld.add(eavesBox);

        // Viền đen mảnh chạy quanh mép diềm mái
        const eavesBlackRim = new THREE.Mesh(new THREE.BoxGeometry(1.165, 0.01, 0.765), estiBlackLineMat);
        eavesBlackRim.position.set(0, 0.88, 0.02);
        bld.add(eavesBlackRim);

        // Mái chóp 4 mái màu xanh ngọc mint (#76c4ba) có gờ chỉ viền đen — xoay trước rồi mới scale để vuông góc chuẩn với diềm mái (không bị xéo hình bình hành)
        const mintRoofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 0.24, 4);
        mintRoofGeo.rotateY(Math.PI / 4);
        mintRoofGeo.scale(1.12, 1, 0.72);
        mintRoofGeo.computeVertexNormals();

        const mintRoof = new THREE.Mesh(mintRoofGeo, estiMintRoofMat);
        mintRoof.position.set(0, 1.059, 0.02);
        mintRoof.castShadow = false;

        const mintRoofWire = new THREE.LineSegments(
          new THREE.EdgesGeometry(mintRoofGeo),
          new THREE.LineBasicMaterial({ color: 0x111317 })
        );
        mintRoofWire.position.set(0, 1.059, 0.02);

        bld.add(mintRoof, mintRoofWire);
      } else if (tile.id === 39) {
        // TÒA NHÀ HÀNH CHÍNH (Trung tâm hành chính.jpg): Exact color-accurate 3D VKU Administration Building
        // 1. Courtyard Base: Beige stone plaza + Terracotta-red tiled center walkway + Green side hedges
        const beigePlaza = new THREE.Mesh(
          new THREE.BoxGeometry(1.56, 0.08, 1.00),
          new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.55 })
        );
        beigePlaza.position.y = 0.04;
        bld.add(beigePlaza);

        // Terracotta-red tiled central carpet walkway
        const redWalkCanvas = document.createElement('canvas');
        redWalkCanvas.width = 256;
        redWalkCanvas.height = 128;
        const rwCtx = redWalkCanvas.getContext('2d');
        rwCtx.fillStyle = '#b84a39';
        rwCtx.fillRect(0, 0, 256, 128);
        rwCtx.strokeStyle = '#7c2d12';
        rwCtx.lineWidth = 3;
        for (let x = 0; x <= 256; x += 32) {
          rwCtx.beginPath(); rwCtx.moveTo(x, 0); rwCtx.lineTo(x, 128); rwCtx.stroke();
        }
        for (let y = 0; y <= 128; y += 24) {
          rwCtx.beginPath(); rwCtx.moveTo(0, y); rwCtx.lineTo(256, y); rwCtx.stroke();
        }
        const redWalkMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.09, 0.36),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(redWalkCanvas), roughness: 0.5 })
        );
        redWalkMesh.position.set(0, 0.045, 0.30);
        bld.add(redWalkMesh);

        // 2. Custom High-Res Texture for the Top Motto Header Banner
        const topBannerCanvas = document.createElement('canvas');
        topBannerCanvas.width = 512;
        topBannerCanvas.height = 192;
        const tbCtx = topBannerCanvas.getContext('2d');
        // Top yellow trim bar
        tbCtx.fillStyle = '#facc15';
        tbCtx.fillRect(0, 0, 512, 18);
        // Royal blue upper band with white university titles
        tbCtx.fillStyle = '#234ea2';
        tbCtx.fillRect(0, 18, 512, 86);
        tbCtx.fillStyle = '#ffffff';
        tbCtx.textAlign = 'center';
        tbCtx.font = '800 18px Inter, sans-serif';
        tbCtx.fillText('ĐẠI HỌC ĐÀ NẴNG', 256, 40);
        tbCtx.font = '900 17px Inter, sans-serif';
        tbCtx.fillText('TRƯỜNG ĐẠI HỌC CNTT VÀ TRUYỀN THÔNG VIỆT - HÀN', 256, 64);
        tbCtx.fillStyle = '#cbd5e1';
        tbCtx.font = '700 12px Inter, sans-serif';
        tbCtx.fillText('VIETNAM - KOREA UNIVERSITY OF INFORMATION AND COMMUNICATION TECHNOLOGY', 256, 86);

        // White middle ribbon with 3-color motto: NHÂN BẢN (Red) - PHỤNG SỰ (Yellow) - KHAI PHÓNG (Blue)
        tbCtx.fillStyle = '#ffffff';
        tbCtx.fillRect(10, 104, 492, 48);
        tbCtx.font = '900 25px Inter, sans-serif';
        tbCtx.textAlign = 'left';
        tbCtx.fillStyle = '#dc2626';
        tbCtx.fillText('NHÂN BẢN', 24, 137);
        tbCtx.fillStyle = '#eab308';
        tbCtx.fillText('- PHỤNG SỰ -', 172, 137);
        tbCtx.fillStyle = '#1d4ed8';
        tbCtx.fillText('KHAI PHÓNG', 342, 137);

        // Bottom 3-chevron arrow bar (Red -> Yellow -> Blue)
        tbCtx.fillStyle = '#1e3a8a';
        tbCtx.fillRect(0, 152, 512, 40);
        // Red arrow segment
        tbCtx.fillStyle = '#dc2626';
        tbCtx.beginPath();
        tbCtx.moveTo(10, 158); tbCtx.lineTo(175, 158); tbCtx.lineTo(190, 172); tbCtx.lineTo(175, 186); tbCtx.lineTo(10, 186);
        tbCtx.closePath(); tbCtx.fill();
        // Yellow arrow segment
        tbCtx.fillStyle = '#facc15';
        tbCtx.beginPath();
        tbCtx.moveTo(180, 158); tbCtx.lineTo(335, 158); tbCtx.lineTo(350, 172); tbCtx.lineTo(335, 186); tbCtx.lineTo(180, 186); tbCtx.lineTo(195, 172);
        tbCtx.closePath(); tbCtx.fill();
        // Blue arrow segment
        tbCtx.fillStyle = '#1d4ed8';
        tbCtx.beginPath();
        tbCtx.moveTo(340, 158); tbCtx.lineTo(502, 158); tbCtx.lineTo(502, 186); tbCtx.lineTo(340, 186); tbCtx.lineTo(355, 172);
        tbCtx.closePath(); tbCtx.fill();
        const topBannerTex = new THREE.CanvasTexture(topBannerCanvas);

        // 3. Custom High-Res Texture for the Recessed Center Stained-Glass VKU Wall & Side Louvers
        const centerWallCanvas = document.createElement('canvas');
        centerWallCanvas.width = 512;
        centerWallCanvas.height = 512;
        const cwCtx = centerWallCanvas.getContext('2d');
        cwCtx.fillStyle = '#1e293b';
        cwCtx.fillRect(0, 0, 512, 512);

        // Left & Right Horizontal Sun-Louver Columns (x: 0..136 and 376..512)
        for (let ly = 8; ly < 420; ly += 18) {
          cwCtx.fillStyle = (ly % 36 === 0) ? '#eab308' : '#38bdf8';
          cwCtx.fillRect(8, ly, 122, 7);
          cwCtx.fillRect(382, ly, 122, 7);
          cwCtx.fillStyle = '#1e3a5f';
          cwCtx.fillRect(8, ly + 7, 122, 9);
          cwCtx.fillRect(382, ly + 7, 122, 9);
        }

        // Center 4x5 Stained-Glass Pastel Mosaic Grid (x: 136..376, y: 0..380)
        const glassPalette = [
          ['#c06058', '#689d94', '#74b49b', '#5085a5'],
          ['#d9534f', '#eab308', '#82c4a6', '#5bc0de'],
          ['#e66c64', '#f5d76e', '#a3d9b8', '#4a90e2'],
          ['#d9534f', '#f0ad4e', '#76b898', '#5bc0de'],
          ['#e07a72', '#f5c76e', '#68b88e', '#3b7dd8']
        ];
        const gx0 = 136, gw = 60, gh = 74;
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 4; c++) {
            cwCtx.fillStyle = glassPalette[r][c];
            cwCtx.fillRect(gx0 + c * gw, r * gh, gw - 4, gh - 4);
            cwCtx.strokeStyle = '#1e293b';
            cwCtx.lineWidth = 4;
            cwCtx.strokeRect(gx0 + c * gw, r * gh, gw - 4, gh - 4);
          }
        }

        // Giant 3-Color VKU Logo + Golden Swoosh Arc on the Stained-Glass Centerpiece
        cwCtx.font = '900 86px Inter, sans-serif';
        cwCtx.textAlign = 'center';
        cwCtx.lineWidth = 8;
        cwCtx.strokeStyle = '#ffffff';
        cwCtx.strokeText('V', 194, 185);
        cwCtx.fillStyle = '#dc2626';
        cwCtx.fillText('V', 194, 185);

        cwCtx.strokeText('K', 256, 185);
        cwCtx.fillStyle = '#facc15';
        cwCtx.fillText('K', 256, 185);

        cwCtx.strokeText('U', 318, 185);
        cwCtx.fillStyle = '#0284c7';
        cwCtx.fillText('U', 318, 185);

        // Golden swoosh arc under VKU
        cwCtx.strokeStyle = '#facc15';
        cwCtx.lineWidth = 10;
        cwCtx.beginPath();
        cwCtx.moveTo(166, 206);
        cwCtx.quadraticCurveTo(256, 184, 346, 206);
        cwCtx.stroke();

        // Ground-floor entrance double glass doors framed by Red (left) & Yellow (right) jambs
        cwCtx.fillStyle = '#dc2626';
        cwCtx.fillRect(166, 385, 18, 127);
        cwCtx.fillStyle = '#facc15';
        cwCtx.fillRect(328, 385, 18, 127);
        cwCtx.fillStyle = '#475569';
        cwCtx.fillRect(184, 385, 144, 127);
        cwCtx.strokeStyle = '#1e293b';
        cwCtx.lineWidth = 5;
        cwCtx.strokeRect(184, 385, 72, 127);
        cwCtx.strokeRect(256, 385, 72, 127);
        const centerWallTex = new THREE.CanvasTexture(centerWallCanvas);

        // 4. Central Portal Frame & Recessed Stained-Glass / Louver Wall
        const portalGreyMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.4 });
        const centerBackWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.94, 0.44),
          [portalGreyMat, portalGreyMat, portalGreyMat, portalGreyMat, new THREE.MeshStandardMaterial({ map: centerWallTex, roughness: 0.35 }), portalGreyMat]
        );
        centerBackWall.position.set(0, 0.52, -0.04);
        centerBackWall.castShadow = true;
        bld.add(centerBackWall);

        // Left & Right Sloped Light-Grey Portal Columns framing the center facade
        [-0.36, 0.36].forEach(px => {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.02, 0.52), portalGreyMat);
          pier.position.set(px, 0.55, 0.0);
          pier.castShadow = true;
          bld.add(pier);
        });

        // Top Motto Header Box crowning the portal
        const topHeaderBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.80, 0.28, 0.54),
          [portalGreyMat, portalGreyMat, yellowMat, portalGreyMat, new THREE.MeshStandardMaterial({ map: topBannerTex, roughness: 0.35 }), portalGreyMat]
        );
        topHeaderBox.position.set(0, 1.12, 0.01);
        topHeaderBox.castShadow = true;
        bld.add(topHeaderBox);

        // 5. Semicircular Entrance Canopy + 2 White Pillars with Red-Yellow-Blue Bands + 12 International Flags
        const canopyRim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.26, 0.055, 24),
          whiteMat
        );
        canopyRim.scale.set(1.18, 1, 0.62);
        canopyRim.position.set(0, 0.42, 0.28);
        const canopyUnder = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.24, 0.04, 24),
          new THREE.MeshStandardMaterial({ color: 0x334155 })
        );
        canopyUnder.scale.set(1.14, 1, 0.58);
        canopyUnder.position.set(0, 0.39, 0.28);
        bld.add(canopyRim, canopyUnder);

        // 2 White Cylindrical Columns with Tricolor (Red - Yellow - Blue) Rings
        [-0.17, 0.17].forEach(px => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 16), whiteMat);
          col.position.set(px, 0.22, 0.32);
          const ringR = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.025, 16), redMat);
          ringR.position.set(px, 0.26, 0.32);
          const ringY = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.025, 16), yellowMat);
          ringY.position.set(px, 0.235, 0.32);
          const ringB = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.025, 16), blueMat);
          ringB.position.set(px, 0.21, 0.32);
          bld.add(col, ringR, ringY, ringB);
        });

        // International Flagpoles flanking the left and right of the entrance pillars
        const flagPalette = [0xdc2626, 0x2563eb, 0xfacc15, 0x16a34a, 0xe11d48, 0x0284c7];
        [-0.33, -0.29, -0.25, 0.25, 0.29, 0.33].forEach((fx, idx) => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
          pole.position.set(fx, 0.16, 0.32);
          const flag = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.14, 8), new THREE.MeshStandardMaterial({ color: flagPalette[idx % flagPalette.length] }));
          flag.position.set(fx, 0.20, 0.32);
          bld.add(pole, flag);
        });

        // 6. Inner 3-Story Sky-Blue Glass Bays (with Red Top Trim, Yellow 2nd-Floor Trim & Blue 1st-Floor Trim)
        const innerBayGlassCanvas = document.createElement('canvas');
        innerBayGlassCanvas.width = 128;
        innerBayGlassCanvas.height = 256;
        const ibCtx = innerBayGlassCanvas.getContext('2d');
        ibCtx.fillStyle = '#dbe3ec';
        ibCtx.fillRect(0, 0, 128, 256);
        // 3 floors of sky-blue glass windows with dark mullions
        [20, 102, 182].forEach(wy => {
          ibCtx.fillStyle = '#6ec1e4';
          ibCtx.fillRect(10, wy, 108, 64);
          ibCtx.strokeStyle = '#1e293b';
          ibCtx.lineWidth = 4;
          ibCtx.strokeRect(10, wy, 108, 64);
          ibCtx.beginPath();
          ibCtx.moveTo(46, wy); ibCtx.lineTo(46, wy + 64);
          ibCtx.moveTo(82, wy); ibCtx.lineTo(82, wy + 64);
          ibCtx.moveTo(10, wy + 32); ibCtx.lineTo(118, wy + 32);
          ibCtx.stroke();
        });
        // Red top band, Yellow mid band, Blue lower band
        ibCtx.fillStyle = '#dc2626';
        ibCtx.fillRect(0, 0, 128, 16);
        ibCtx.fillStyle = '#facc15';
        ibCtx.fillRect(0, 86, 128, 14);
        ibCtx.fillStyle = '#1d4ed8';
        ibCtx.fillRect(0, 168, 128, 14);
        const innerBayMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(innerBayGlassCanvas), roughness: 0.35 });

        [-0.50, 0.50].forEach(bx => {
          const innerBay = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.88, 0.42),
            [portalGreyMat, portalGreyMat, redMat, portalGreyMat, innerBayMat, portalGreyMat]
          );
          innerBay.position.set(bx, 0.48, -0.02);
          innerBay.castShadow = true;
          bld.add(innerBay);
        });

        // 7. Outer Angled White-Grid Wings (with Red Roof Cap & Red/Yellow Grid Accent Panels)
        const outerWingCanvas = document.createElement('canvas');
        outerWingCanvas.width = 256;
        outerWingCanvas.height = 256;
        const owCtx = outerWingCanvas.getContext('2d');
        owCtx.fillStyle = '#f8fafc';
        owCtx.fillRect(0, 0, 256, 256);
        // Red top roofline cap
        owCtx.fillStyle = '#dc2626';
        owCtx.fillRect(0, 0, 256, 18);
        // Colored Mondrian accent panels in the white grid (Red & Yellow squares matching Trung tâm hành chính.jpg)
        owCtx.fillStyle = '#dc2626';
        owCtx.fillRect(192, 64, 60, 28);
        owCtx.fillRect(64, 172, 64, 24);
        owCtx.fillStyle = '#facc15';
        owCtx.fillRect(128, 118, 64, 26);
        owCtx.fillRect(128, 172, 64, 24);
        // Framed casement windows
        [[32, 68], [116, 68], [32, 198], [116, 198]].forEach(([wx, wy]) => {
          owCtx.fillStyle = '#5da9d6';
          owCtx.fillRect(wx, wy, 44, 48);
          owCtx.strokeStyle = '#1e293b';
          owCtx.lineWidth = 5;
          owCtx.strokeRect(wx, wy, 44, 48);
        });
        // Crisp dark grid lines across the white facade
        owCtx.strokeStyle = '#334155';
        owCtx.lineWidth = 4;
        [64, 128, 192].forEach(gx => {
          owCtx.beginPath(); owCtx.moveTo(gx, 18); owCtx.lineTo(gx, 256); owCtx.stroke();
        });
        [64, 118, 172, 224].forEach(gy => {
          owCtx.beginPath(); owCtx.moveTo(0, gy); owCtx.lineTo(256, gy); owCtx.stroke();
        });
        const outerWingMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(outerWingCanvas), roughness: 0.4 });

        [-0.72, 0.72].forEach((wx, idx) => {
          const outerWing = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.90, 0.44),
            [whiteMat, whiteMat, redMat, whiteMat, outerWingMat, whiteMat]
          );
          outerWing.position.set(wx, 0.49, 0.06);
          outerWing.rotation.y = idx === 0 ? 0.30 : -0.30;
          outerWing.castShadow = true;
          bld.add(outerWing);

          // Green trees & hedges flanking the outer wings
          const treeCrown = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), greenMat);
          treeCrown.position.set(wx * 1.05, 0.34, 0.32);
          bld.add(treeCrown);
        });
      } else if (tile.id === 5) {
        // PHÒNG TRƯNG BÀY MỸ THUẬT (Phòng trưng bày.jpg): Chuẩn bảng màu & chi tiết 4 đồ án trưng bày (không lấy nhân vật)
        const galWallCyanMat = new THREE.MeshStandardMaterial({ color: 0xc6f3f8, roughness: 0.38 });
        const galFloorSlateMat = new THREE.MeshStandardMaterial({ color: 0x8bb4be, roughness: 0.42 });
        const galWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 });
        const galSoftGreyMat = new THREE.MeshStandardMaterial({ color: 0xdbe7ec, roughness: 0.38 });
        const galBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 });
        const galGoldWoodMat = new THREE.MeshStandardMaterial({ color: 0xc8963e, roughness: 0.4 });
        const galDarkGreyFrameMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.42 });
        const galNavyMat = new THREE.MeshStandardMaterial({ color: 0x162447, roughness: 0.38 });

        // 1. Sàn phòng trưng bày màu xanh xám lạnh (#8bb4be) + Tường hậu màu xanh ngọc băng (#c6f3f8)
        const floor = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.08, 0.96), galFloorSlateMat);
        floor.position.y = 0.04;
        floor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.90, 0.06), galWallCyanMat);
        backWall.position.set(0, 0.49, -0.44);
        const leftWallStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.90, 0.24), galWallCyanMat);
        leftWallStrip.position.set(-0.745, 0.49, -0.35);
        bld.add(floor, backWall, leftWallStrip);

        // 2. Kệ trưng bày dài màu trắng tinh (#f8fafc) chạy ngang suốt tường hậu + Bục trắng bên trái
        const longShelfTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.04, 0.24), galWhiteMat);
        longShelfTop.position.set(0, 0.34, -0.32);
        longShelfTop.castShadow = true;
        const longShelfFront = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.26, 0.22), galSoftGreyMat);
        longShelfFront.position.set(0, 0.20, -0.33);
        const shelfBlackEdge = new THREE.Mesh(new THREE.BoxGeometry(1.525, 0.008, 0.245), galBlackLineMat);
        shelfBlackEdge.position.set(0, 0.32, -0.32);

        // Bục trắng phụ bên mép trái
        const leftSidePedestal = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.32), galSoftGreyMat);
        leftSidePedestal.position.set(-0.66, 0.21, -0.06);
        bld.add(longShelfTop, longShelfFront, shelfBlackEdge, leftSidePedestal);

        // 3. Bốn Bảng Pano Đồ Án Mỹ Thuật Số Đóng Khung Treo Trên Tường Hậu (Vẽ chuẩn chi tiết từng bức)
        function createGalleryPosterTexture(type) {
          const c = document.createElement('canvas');
          c.width = 512;
          c.height = 320;
          const ctx = c.getContext('2d');

          if (type === 1) {
            // Bức 1: Bộ nhận diện thương hiệu LacVietAir (Nền kem trắng, guideline vàng nâu, thẻ, cốc, túi, sách)
            ctx.fillStyle = '#fdfbf7';
            ctx.fillRect(0, 0, 512, 320);
            ctx.strokeStyle = '#d4a359';
            ctx.lineWidth = 6;
            ctx.strokeRect(10, 10, 492, 300);

            // Cụm logo & chữ Aa bên trái
            ctx.fillStyle = '#d49b35';
            ctx.beginPath(); ctx.arc(68, 52, 18, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1e293b';
            ctx.font = '900 28px Inter, sans-serif';
            ctx.fillText('aA', 42, 125);
            // Bảng màu guideline vàng & nâu đen
            ctx.fillStyle = '#e5a93c'; ctx.fillRect(112, 42, 40, 40);
            ctx.fillStyle = '#27272a'; ctx.fillRect(42, 148, 56, 42);
            // Các ấn phẩm: phong bì, thẻ, cốc, gối cổ, túi tote, poster du lịch bên phải
            ctx.fillStyle = '#eab308';
            ctx.fillRect(185, 38, 95, 24);
            ctx.fillRect(295, 78, 86, 36);
            ctx.fillRect(160, 152, 24, 38);
            ctx.fillRect(200, 156, 32, 32);
            // 3 Cột poster ảnh phong경 bên phải
            ['#60a5fa', '#f59e0b', '#38bdf8'].forEach((col, i) => {
              ctx.fillStyle = col;
              ctx.fillRect(398 + (i % 2) * 48, 36 + i * 78, 44, 68);
            });
          } else if (type === 2) {
            // Bức 2: Infographic "LỊCH SỬ MỸ THUẬT THỜI LÝ" (Nền trắng, chữ tiêu đề nổi bật, kiến trúc chùa/điện mái đỏ, tượng Phật xám, đầu rồng)
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 512, 320);

            // Tiêu đề góc phải trên
            ctx.textAlign = 'right';
            ctx.fillStyle = '#334155';
            ctx.font = '900 22px Inter, sans-serif';
            ctx.fillText('LỊCH SỬ MỸ THUẬT', 485, 48);
            ctx.fillStyle = '#b91c1c';
            ctx.font = '900 34px Inter, sans-serif';
            ctx.fillText('THỜI LÝ', 485, 86);

            // Tượng Phật đá màu xám xanh ở bên trái-giữa
            ctx.fillStyle = '#64748b';
            ctx.beginPath(); ctx.arc(156, 126, 16, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(156, 168, 28, 34, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillRect(122, 194, 68, 18);

            // Các cổ vật & phù điêu lá đề đỏ nâu góc trái trên
            ctx.fillStyle = '#9a3412';
            ctx.beginPath(); ctx.moveTo(56, 32); ctx.lineTo(78, 78); ctx.lineTo(34, 78); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.arc(118, 62, 18, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#374151';
            ctx.beginPath(); ctx.arc(188, 64, 20, 0, Math.PI * 2); ctx.fill();

            // Công trình kiến trúc Điện Thời Lý mái ngói đỏ cam rực rỡ ở góc phải dưới
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(235, 225); ctx.lineTo(365, 195); ctx.lineTo(475, 228); ctx.lineTo(355, 258);
            ctx.closePath(); ctx.fill();
            // Tầng mái đỏ cam 1 & 2
            ctx.fillStyle = '#c2410c';
            ctx.beginPath();
            ctx.moveTo(245, 185); ctx.lineTo(360, 145); ctx.lineTo(465, 178); ctx.lineTo(355, 212);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#9a3412';
            ctx.beginPath();
            ctx.moveTo(275, 152); ctx.lineTo(360, 122); ctx.lineTo(435, 148); ctx.lineTo(355, 174);
            ctx.closePath(); ctx.fill();
            // Thân cột đỏ dưới mái
            ctx.fillStyle = '#7c2d12';
            ctx.fillRect(285, 185, 135, 42);

            // Dãy 6 ô gốm men ngọc / hoa văn ở cạnh đáy
            ['#94a3b8', '#cbd5e1', '#eab308', '#a16207', '#94a3b8', '#d97706'].forEach((col, idx) => {
              ctx.fillStyle = col;
              ctx.fillRect(62 + idx * 52, 262, 36, 36);
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 2;
              ctx.strokeRect(62 + idx * 52, 262, 36, 36);
            });
          } else if (type === 3) {
            // Bức 3: Poster "Hai Bà Trưng" (Nền vàng ánh kim - cam rực rỡ, đại cảnh sử thi và dòng chữ thư pháp đỏ cam ở giữa)
            const bgGrad = ctx.createLinearGradient(0, 0, 512, 320);
            bgGrad.addColorStop(0, '#fef08a');
            bgGrad.addColorStop(0.5, '#fffbeb');
            bgGrad.addColorStop(1, '#fde047');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, 512, 320);

            // Các mảng màu hào quang cam vàng và bóng cờ hiệu sử thi ở hai bên
            ctx.fillStyle = '#d97706';
            ctx.beginPath(); ctx.arc(95, 155, 85, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#b45309';
            ctx.beginPath(); ctx.arc(415, 145, 78, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#78350f';
            ctx.fillRect(18, 235, 476, 65);

            // Chữ tiêu đề lớn "Hai Bà TRƯNG" màu đỏ cam viền trắng nổi bật chính giữa
            ctx.textAlign = 'center';
            ctx.font = 'italic 900 58px Inter, sans-serif';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 10;
            ctx.strokeText('Hai Bà', 256, 155);
            ctx.fillStyle = '#c2410c';
            ctx.fillText('Hai Bà', 256, 155);

            ctx.font = '900 52px Inter, sans-serif';
            ctx.strokeText('TRƯNG', 256, 212);
            ctx.fillStyle = '#b91c1c';
            ctx.fillText('TRƯNG', 256, 212);
          } else {
            // Bức 4: Poster "Thượng Đỉnh Yến" (Nền vàng đồng cung đình & xanh navy đậm, chữ vàng kim, bộ túi/hộp quà xanh đen sang trọng)
            const yenGrad = ctx.createLinearGradient(0, 0, 512, 320);
            yenGrad.addColorStop(0, '#c89d54');
            yenGrad.addColorStop(0.55, '#9a7132');
            yenGrad.addColorStop(1, '#1e293b');
            ctx.fillStyle = yenGrad;
            ctx.fillRect(0, 0, 512, 320);

            // Đám mây/làn sóng vàng đồng uốn lượn
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.ellipse(150, 175, 130, 28, 0.12, 0, Math.PI * 2);
            ctx.fill();

            // Tiêu đề "Thượng Đỉnh Yến" màu vàng kim bên trái
            ctx.textAlign = 'left';
            ctx.fillStyle = '#fef08a';
            ctx.font = '900 34px Inter, sans-serif';
            ctx.fillText('Thượng Đỉnh Yến', 42, 78);
            ctx.fillStyle = '#fde047';
            ctx.font = '700 18px Inter, sans-serif';
            ctx.fillText('Tinh tế theo từng giọt', 48, 112);
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 26px Inter, sans-serif';
            ctx.fillText('25%', 135, 165);

            // Hình bộ túi xách & hộp quà màu xanh navy đậm (#162447) bên phải poster
            ctx.fillStyle = '#172554';
            ctx.fillRect(285, 118, 125, 115);
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 3;
            ctx.strokeRect(285, 118, 125, 115);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(340, 185, 128, 86);
            ctx.strokeRect(340, 185, 128, 86);
          }
          const tex = new THREE.CanvasTexture(c);
          tex.anisotropy = 4;
          return tex;
        }

        const posterConfigs = [
          { x: -0.54, type: 1, frameMat: galGoldWoodMat },
          { x: -0.18, type: 2, frameMat: galDarkGreyFrameMat },
          { x:  0.18, type: 3, frameMat: galGoldWoodMat },
          { x:  0.54, type: 4, frameMat: galNavyMat }
        ];
        posterConfigs.forEach(({ x, type, frameMat }) => {
          const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.03), frameMat);
          frameMesh.position.set(x, 0.65, -0.405);
          frameMesh.castShadow = true;
          const artMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.29, 0.33, 0.036),
            [frameMat, frameMat, frameMat, frameMat, new THREE.MeshBasicMaterial({ map: createGalleryPosterTexture(type) }), frameMat]
          );
          artMesh.position.set(x, 0.65, -0.405);
          bld.add(frameMesh, artMesh);
        });

        // 4. Các hiện vật & ấn phẩm đặt trên Kệ Trưng Bày Dài (Không lấy mô hình nhân vật/tượng người)
        // Kệ 1 (dưới bảng LacVietAir): Lịch bàn trắng, sổ vàng, mô hình máy bay trắng-vàng trên chân đế, sách hướng dẫn đứng màu vàng
        const calWhite = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.04), galWhiteMat);
        calWhite.position.set(-0.68, 0.39, -0.30);
        const yellowBook1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.03), new THREE.MeshStandardMaterial({ color: 0xeab308 }));
        yellowBook1.position.set(-0.58, 0.385, -0.28);
        yellowBook1.rotation.y = 0.25;
        // Mô hình máy bay trắng-vàng nhỏ trên giá đỡ
        const planeFuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.075, 10), galWhiteMat);
        planeFuselage.rotation.z = Math.PI / 2.3;
        planeFuselage.position.set(-0.44, 0.42, -0.28);
        const planeWings = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.07), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
        planeWings.position.set(-0.44, 0.42, -0.28);
        const planeStand = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.015, 0.05, 8), galSoftGreyMat);
        planeStand.position.set(-0.44, 0.385, -0.28);
        const standBookYellow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.025), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
        standBookYellow.position.set(-0.37, 0.40, -0.27);
        standBookYellow.rotation.y = -0.3;
        bld.add(calWhite, yellowBook1, planeFuselage, planeWings, planeStand, standBookYellow);

        // Kệ 2 (dưới bảng Thời Lý): Hộp ấn phẩm đỏ nâu + Lịch bàn chữ A màu đỏ có lò xo trên đỉnh
        const lyBox = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.035), new THREE.MeshStandardMaterial({ color: 0x991b1b }));
        lyBox.position.set(-0.27, 0.39, -0.28);
        const redTentCal = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.08, 4), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
        redTentCal.rotation.y = Math.PI / 4;
        redTentCal.scale.set(1.2, 1, 0.7);
        redTentCal.position.set(-0.09, 0.40, -0.28);
        bld.add(lyBox, redTentCal);

        // Kệ 3 (dưới bảng Hai Bà Trưng): Chỉ để 3 đế gỗ tròn trưng bày màu nâu sẫm (bỏ 3 tượng nhân vật theo yêu cầu)
        [0.10, 0.18, 0.25].forEach(dx => {
          const woodBaseDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(0.028, 0.032, 0.016, 16),
            new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5 })
          );
          woodBaseDisc.position.set(dx, 0.368, -0.28);
          bld.add(woodBaseDisc);
        });

        // Kệ 4 (dưới bảng Thượng Đỉnh Yến): Túi giấy xanh navy đậm + Hộp quà mở có 6 ngăn đỏ/vàng + Các hũ yến chưng nắp vàng & hộp xanh lá
        const navyBag = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.035), galNavyMat);
        navyBag.position.set(0.39, 0.405, -0.28);
        const openGiftBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.045), galNavyMat);
        openGiftBox.position.set(0.49, 0.39, -0.28);
        const giftInner = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.048), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
        giftInner.position.set(0.49, 0.39, -0.28);
        // Cụm hũ yến nhỏ và hộp xanh lá bên phải kệ
        [0.58, 0.61, 0.64].forEach((jx, i) => {
          const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.035, 10), galWhiteMat);
          jar.position.set(jx, 0.375, -0.27 + (i % 2) * 0.02);
          const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 10), galGoldWoodMat);
          lid.position.set(jx, 0.395, -0.27 + (i % 2) * 0.02);
          bld.add(jar, lid);
        });
        const greenTeaBox = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.06, 0.028), new THREE.MeshStandardMaterial({ color: 0x15803d }));
        greenTeaBox.position.set(0.68, 0.39, -0.28);
        bld.add(navyBag, openGiftBox, giftInner, greenTeaBox);

        // 5. BÀN TRIỂN LÃM BÊN TRÁI: Đồ án Thiết kế Sự kiện Bóng đá (Thảm sân cỏ nhiều màu, 2 khung thành lưới trắng, 2 túi giấy trắng, hộp vuông, màn hình cong "WE ARE 26" — không lấy mô hình cầu thủ)
        const leftTable = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.44), galWhiteMat);
        leftTable.position.set(-0.39, 0.11, 0.22);
        leftTable.castShadow = true;
        leftTable.receiveShadow = true;
        bld.add(leftTable);

        // Thảm sân bóng đá nghệ thuật kết hợp hoa văn xanh lá - xanh dương - đỏ - vàng
        const pitchCanvas = document.createElement('canvas');
        pitchCanvas.width = 256;
        pitchCanvas.height = 160;
        const ptCtx = pitchCanvas.getContext('2d');
        ptCtx.fillStyle = '#059669';
        ptCtx.fillRect(0, 0, 256, 160);
        // Mảng màu nghệ thuật bao quanh viền thảm (Xanh dương góc trái, Đỏ trên, Vàng/Đỏ dưới)
        ptCtx.fillStyle = '#1d4ed8';
        ptCtx.beginPath(); ptCtx.arc(28, 80, 52, 0, Math.PI * 2); ptCtx.fill();
        ptCtx.fillStyle = '#dc2626';
        ptCtx.fillRect(45, 0, 160, 24);
        ptCtx.fillStyle = '#eab308';
        ptCtx.beginPath(); ptCtx.ellipse(95, 148, 45, 18, 0, 0, Math.PI * 2); ptCtx.fill();
        // Mặt sân cỏ xanh ở giữa & vạch kẻ sân trắng
        ptCtx.fillStyle = '#10b981';
        ptCtx.fillRect(36, 22, 184, 112);
        ptCtx.strokeStyle = '#ffffff';
        ptCtx.lineWidth = 4;
        ptCtx.strokeRect(36, 22, 184, 112);
        ptCtx.beginPath();
        ptCtx.moveTo(128, 22); ptCtx.lineTo(128, 134);
        ptCtx.arc(128, 78, 22, 0, Math.PI * 2);
        ptCtx.stroke();
        ptCtx.strokeRect(36, 48, 26, 60);
        ptCtx.strokeRect(194, 48, 26, 60);

        const soccerPitchMat = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.012, 0.32),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(pitchCanvas), roughness: 0.4 })
        );
        soccerPitchMat.position.set(-0.37, 0.186, 0.24);
        bld.add(soccerPitchMat);

        // 2 Khung thành lưới trắng đặt ở 2 đầu sân bóng
        const goalWireMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, wireframe: true });
        [-0.56, -0.18].forEach(gx => {
          const goalNet = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.065, 0.11), goalWireMat);
          goalNet.position.set(gx, 0.22, 0.24);
          bld.add(goalNet);
        });

        // 2 Túi giấy mua sắm màu trắng ("WE ARE 26" & logo Adidas) ở góc trái sau của bàn
        [-0.58, -0.51].forEach((bx, idx) => {
          const bag = new THREE.Mesh(
            new THREE.BoxGeometry(0.075, 0.13, 0.045),
            new THREE.MeshStandardMaterial({ map: createSignTexture('26', 'ADIDAS', '#111827', '#ffffff') })
          );
          bag.position.set(bx, 0.245, 0.07 + idx * 0.015);
          bag.rotation.y = 0.18;
          bld.add(bag);
        });

        // Hộp vuông "WE ARE 26" ở góc trái trước của bàn
        const cubeBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.08, 0.075),
          new THREE.MeshStandardMaterial({ map: createSignTexture('26', 'WORLD CUP', '#111827', '#ffffff') })
        );
        cubeBox.position.set(-0.64, 0.22, 0.23);
        cubeBox.rotation.y = 0.25;
        bld.add(cubeBox);

        // Màn hình máy tính cong hiển thị poster "WE ARE 26" trên chân đế bạc ở góc phải sau của bàn trái
        const monStand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.028, 0.08, 12), galSoftGreyMat);
        monStand.position.set(-0.21, 0.22, 0.09);
        const monScreen = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.14, 0.018),
          [galBlackLineMat, galBlackLineMat, galBlackLineMat, galBlackLineMat, new THREE.MeshBasicMaterial({ map: createSignTexture('WE ARE', '26', '#111827', '#ffffff') }), galBlackLineMat]
        );
        monScreen.position.set(-0.21, 0.29, 0.09);
        monScreen.rotation.y = -0.38;
        bld.add(monStand, monScreen);

        // 6. BÀN TRIỂN LÃM BÊN PHẢI: Đồ án Thiết kế Boardgame Du lịch / Văn hóa (Bàn cờ lớn, dây đeo thẻ đỏ, thẻ bài & xúc xắc hồng)
        const rightTable = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.44), galWhiteMat);
        rightTable.position.set(0.39, 0.11, 0.22);
        rightTable.castShadow = true;
        rightTable.receiveShadow = true;
        bld.add(rightTable);

        // Mặt bàn cờ Boardgame nhiều ô màu sắc quanh rìa và bản đồ sáng ở trung tâm
        const bgCanvas = document.createElement('canvas');
        bgCanvas.width = 256;
        bgCanvas.height = 192;
        const bgCtx = bgCanvas.getContext('2d');
        bgCtx.fillStyle = '#5c4033';
        bgCtx.fillRect(0, 0, 256, 192);
        bgCtx.fillStyle = '#fef9c3';
        bgCtx.fillRect(14, 14, 228, 164);

        // Vẽ các ô màu vòng quanh chu vi bàn cờ
        const tileColors = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#ec4899', '#eab308'];
        for (let i = 0; i < 8; i++) {
          bgCtx.fillStyle = tileColors[i % tileColors.length];
          bgCtx.fillRect(14 + i * 28.5, 14, 26, 22);
          bgCtx.fillRect(14 + i * 28.5, 156, 26, 22);
        }
        for (let j = 1; j < 5; j++) {
          bgCtx.fillStyle = tileColors[(j + 2) % tileColors.length];
          bgCtx.fillRect(14, 14 + j * 28, 26, 24);
          bgCtx.fillRect(216, 14 + j * 28, 26, 24);
        }
        // Đường đi & cụm bản đồ ở tâm bàn cờ
        bgCtx.fillStyle = '#fde68a';
        bgCtx.beginPath();
        bgCtx.moveTo(60, 140); bgCtx.lineTo(135, 55); bgCtx.lineTo(205, 140);
        bgCtx.closePath(); bgCtx.fill();

        const boardGameSlab = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.015, 0.34),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(bgCanvas), roughness: 0.42 })
        );
        boardGameSlab.position.set(0.39, 0.188, 0.22);
        bld.add(boardGameSlab);

        // Các mô hình kiến trúc thu nhỏ (cổng đền đỏ, vòng thành, lâu đài vàng) & 2 viên xúc xắc hồng trên mặt bàn cờ
        const miniGate = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.035), new THREE.MeshStandardMaterial({ color: 0x991b1b }));
        miniGate.position.set(0.42, 0.22, 0.29);
        const miniArena = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.035, 14), new THREE.MeshStandardMaterial({ color: 0xe11d48 }));
        miniArena.position.set(0.28, 0.21, 0.18);
        const miniYellowFort = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.04, 0.038), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
        miniYellowFort.position.set(0.50, 0.21, 0.19);
        // 2 viên xúc xắc màu hồng tươi trên bàn cờ
        const pinkDieMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e });
        const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), pinkDieMat);
        die1.position.set(0.33, 0.206, 0.28);
        const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), pinkDieMat);
        die2.position.set(0.36, 0.206, 0.28);
        bld.add(miniGate, miniArena, miniYellowFort, die1, die2);

        // Thẻ đeo bảng tên trắng kèm dây đeo màu đỏ cam đặt ở bên trái bàn phải
        const badgeCard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.006, 0.038), galWhiteMat);
        badgeCard.position.set(0.14, 0.184, 0.28);
        badgeCard.rotation.y = 0.55;
        const redLanyard = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 20), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
        redLanyard.rotation.x = Math.PI / 2;
        redLanyard.scale.set(1.6, 0.5, 1);
        redLanyard.position.set(0.19, 0.185, 0.21);
        redLanyard.rotation.z = -0.65;
        bld.add(badgeCard, redLanyard);

        // 2 xấp thẻ bài đặt ở góc phải trước của bàn phải
        [0.64, 0.68].forEach(cx => {
          const cardDeck = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.045), galWhiteMat);
          cardDeck.position.set(cx, 0.186, 0.34);
          cardDeck.rotation.y = -0.2;
          bld.add(cardDeck);
        });
      } else if (tile.id === 27) {
        // VĂN PHÒNG ĐOÀN (Văn phòng đoàn.jpg): Chuẩn bảng màu & chi tiết vách kính cây xanh, bàn họp bầu dục gỗ nâu, bảng tên VĂN PHÒNG ĐOÀN, 4 laptop & 4 ghế xoay (không lấy nhân vật)
        const vpdWalnutTopMat = new THREE.MeshStandardMaterial({ color: 0x5c3828, roughness: 0.36 });
        const vpdWalnutDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b2216, roughness: 0.44 });
        const vpdWalnutPanelMat = new THREE.MeshStandardMaterial({ color: 0x4a2c1d, roughness: 0.42 });
        const vpdChromeLegMat = new THREE.MeshStandardMaterial({ color: 0xc8d0d8, metalness: 0.65, roughness: 0.22 });
        const vpdGreyMatPad = new THREE.MeshStandardMaterial({ color: 0x8d949e, roughness: 0.42 });
        const vpdChairDarkMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.45 });
        const vpdChairMeshMat = new THREE.MeshStandardMaterial({ color: 0x3d434d, roughness: 0.5 });
        const vpdLaptopSilverMat = new THREE.MeshStandardMaterial({ color: 0x8e96a0, metalness: 0.45, roughness: 0.3 });
        const vpdBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.5 });

        // 1. Sàn gạch vuông màu xám kem sáng (#d5d0c5) có đường mạch gạch xám (#9e9a90) hội tụ theo phối cảnh
        const floorCanvas = document.createElement('canvas');
        floorCanvas.width = 512;
        floorCanvas.height = 384;
        const flCtx = floorCanvas.getContext('2d');
        flCtx.fillStyle = '#d5d0c5';
        flCtx.fillRect(0, 0, 512, 384);

        // Đổ bóng nhẹ dưới gầm bàn họp
        flCtx.fillStyle = 'rgba(40, 30, 25, 0.22)';
        flCtx.beginPath();
        flCtx.ellipse(256, 225, 165, 58, 0, 0, Math.PI * 2);
        flCtx.fill();

        flCtx.strokeStyle = '#9e9a90';
        flCtx.lineWidth = 2.5;
        [48, 108, 178, 260, 355].forEach(y => {
          flCtx.beginPath();
          flCtx.moveTo(0, y);
          flCtx.lineTo(512, y);
          flCtx.stroke();
        });
        for (let i = -1; i <= 7; i++) {
          const topX = i * 76;
          const botX = (i - 3) * 108 + 256;
          flCtx.beginPath();
          flCtx.moveTo(topX, 0);
          flCtx.lineTo(botX, 384);
          flCtx.stroke();
        }

        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(floorCanvas), roughness: 0.38 })
        );
        floorMesh.position.y = 0.04;
        floorMesh.receiveShadow = true;
        bld.add(floorMesh);

        // 2. Vách Kính Toàn Cảnh Phía Sau (4 khoang kính lớn ngăn bằng đố nhôm xám, nhìn ra tán cây xanh mướt nhiều lớp & bầu trời đô thị ở giữa)
        const windowCanvas = document.createElement('canvas');
        windowCanvas.width = 1024;
        windowCanvas.height = 512;
        const wCtx = windowCanvas.getContext('2d');

        // Nền bầu trời xanh da trời sáng & bóng các tòa nhà thành phố mờ ở khoang giữa
        const skyGrad = wCtx.createLinearGradient(0, 0, 0, 440);
        skyGrad.addColorStop(0, '#a2d9f7');
        skyGrad.addColorStop(1, '#d8f0fc');
        wCtx.fillStyle = skyGrad;
        wCtx.fillRect(0, 0, 1024, 440);

        // Bóng nhà cao tầng màu xanh xám nhạt ở khoang kính trung tâm
        wCtx.fillStyle = '#8abce0';
        [[310, 140, 75, 300], [395, 90, 95, 350], [500, 175, 70, 265]].forEach(([bx, by, bw, bh]) => {
          wCtx.fillRect(bx, by, bw, bh);
        });
        // Các vệt nắng trắng xiên chéo qua bầu trời
        wCtx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        [[320, 440, 460, 0, 55], [470, 440, 610, 0, 35]].forEach(([x1, y1, x2, y2, w]) => {
          wCtx.beginPath();
          wCtx.moveTo(x1, y1); wCtx.lineTo(x2, y2); wCtx.lineTo(x2 + w, y2); wCtx.lineTo(x1 + w, y1);
          wCtx.closePath(); wCtx.fill();
        });

        // Tán cây xanh mướt nhiều lớp (Xanh đậm #1b8a3d -> Xanh lá tươi #40c057 -> Xanh nõn chuối #8ce99a) ở bên trái và bên phải
        const foliageCircles = [
          // Cụm tán cây bên trái
          [70, 140, 150, '#1b8a3d'], [210, 120, 135, '#2b9e48'], [310, 180, 115, '#40c057'],
          [40, 280, 125, '#2b9e48'], [175, 260, 120, '#51cf66'], [115, 115, 95, '#69db7c'],
          [235, 95, 75, '#8ce99a'], [285, 210, 68, '#8ce99a'],
          // Cụm tán cây bên phải
          [690, 150, 155, '#1b8a3d'], [860, 130, 160, '#2b9e48'], [980, 220, 140, '#1b8a3d'],
          [650, 260, 120, '#40c057'], [790, 240, 130, '#51cf66'], [930, 290, 125, '#40c057'],
          [680, 120, 95, '#69db7c'], [830, 110, 105, '#8ce99a'], [955, 160, 80, '#8ce99a']
        ];
        foliageCircles.forEach(([cx, cy, r, col]) => {
          wCtx.fillStyle = col;
          wCtx.beginPath();
          wCtx.arc(cx, cy, r, 0, Math.PI * 2);
          wCtx.fill();
          wCtx.strokeStyle = '#14532d';
          wCtx.lineWidth = 3;
          wCtx.stroke();
        });

        // Thân cây & cành cây màu nâu xanh đậm bên dưới tán lá
        wCtx.strokeStyle = '#3a4f28';
        wCtx.lineWidth = 22;
        wCtx.lineCap = 'round';
        [
          [85, 440, 115, 220], [115, 280, 60, 190], [115, 260, 165, 180],
          [860, 440, 825, 230], [825, 280, 755, 185], [825, 260, 895, 175]
        ].forEach(([x1, y1, x2, y2]) => {
          wCtx.beginPath();
          wCtx.moveTo(x1, y1);
          wCtx.lineTo(x2, y2);
          wCtx.stroke();
        });

        // Đố cửa sổ dọc màu xám bạc (#8d959e) viền đen chia 4 khoang kính lớn
        [258, 766].forEach(mx => {
          wCtx.fillStyle = '#8d959e';
          wCtx.fillRect(mx - 10, 0, 20, 440);
          wCtx.strokeStyle = '#111317';
          wCtx.lineWidth = 4;
          wCtx.strokeRect(mx - 10, 0, 20, 440);
        });

        // Len chân tường cao màu xám sáng (#b0b5ba) & gờ chỉ xám đậm (#7d848c) dưới đáy vách kính
        wCtx.fillStyle = '#7d848c';
        wCtx.fillRect(0, 434, 1024, 16);
        wCtx.fillStyle = '#b0b5ba';
        wCtx.fillRect(0, 450, 1024, 62);
        wCtx.strokeStyle = '#111317';
        wCtx.lineWidth = 4;
        wCtx.strokeRect(0, 434, 1024, 16);
        wCtx.strokeRect(0, 450, 1024, 62);

        // Viền đen bao quanh toàn bộ khung tường kính
        wCtx.lineWidth = 8;
        wCtx.strokeRect(4, 4, 1016, 504);

        const winTex = new THREE.CanvasTexture(windowCanvas);
        winTex.anisotropy = 4;
        const backWallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.84, 0.05),
          [
            vpdChromeLegMat, vpdChromeLegMat, vpdBlackLineMat, vpdChromeLegMat,
            new THREE.MeshBasicMaterial({ map: winTex }),
            vpdChromeLegMat
          ]
        );
        backWallMesh.position.set(0, 0.46, -0.44);
        bld.add(backWallMesh);

        // 3. Bàn Họp Lớn Hình Bầu Dục Gỗ Óc Chó Nâu Trầm (#5c3828) + Yếm Bàn Khung Chỉ Nổi + 2 Chân Trụ Inox Bạc
        const tableGroup = new THREE.Group();
        tableGroup.position.set(0, 0.08, 0.08);

        // Texture mặt bàn bầu dục có vân gỗ nâu ấm + tấm lót giữa màu xám (#8d949e)
        const topCanvas = document.createElement('canvas');
        topCanvas.width = 512;
        topCanvas.height = 256;
        const tpCtx = topCanvas.getContext('2d');
        tpCtx.fillStyle = '#5c3828';
        tpCtx.fillRect(0, 0, 512, 256);
        // Đường vân gỗ ngang mảnh
        tpCtx.strokeStyle = '#42261a';
        tpCtx.lineWidth = 2;
        for (let y = 12; y < 256; y += 16) {
          tpCtx.beginPath(); tpCtx.moveTo(0, y); tpCtx.lineTo(512, y); tpCtx.stroke();
        }
        // Tấm lót bầu dục dài màu xám (#8d949e) viền đen ở chính giữa mặt bàn
        tpCtx.fillStyle = '#8d949e';
        tpCtx.strokeStyle = '#111317';
        tpCtx.lineWidth = 4;
        tpCtx.beginPath();
        tpCtx.roundRect(136, 98, 240, 52, 26);
        tpCtx.fill();
        tpCtx.stroke();

        const tableTopTex = new THREE.CanvasTexture(topCanvas);
        const tableTopMat = new THREE.MeshStandardMaterial({ map: tableTopTex, roughness: 0.34 });

        // Mặt bàn bầu dục dày có gờ cạnh nâu sẫm
        const ovalTop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.032, 36),
          [vpdWalnutDarkMat, tableTopMat, vpdWalnutDarkMat]
        );
        ovalTop.scale.set(1.26, 1, 0.66);
        ovalTop.position.set(0, 0.22, 0);
        ovalTop.castShadow = true;
        ovalTop.receiveShadow = true;

        const ovalRim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.455, 0.448, 0.014, 36),
          vpdBlackLineMat
        );
        ovalRim.scale.set(1.26, 1, 0.66);
        ovalRim.position.set(0, 0.205, 0);
        tableGroup.add(ovalTop, ovalRim);

        // Yếm bàn gỗ nâu trầm ở giữa có khung chỉ nổi hình chữ nhật vát góc (đúng thiết kế chân bàn trong ảnh)
        const modestyCanvas = document.createElement('canvas');
        modestyCanvas.width = 512;
        modestyCanvas.height = 192;
        const mdCtx = modestyCanvas.getContext('2d');
        mdCtx.fillStyle = '#4a2c1d';
        mdCtx.fillRect(0, 0, 512, 192);
        mdCtx.strokeStyle = '#111317';
        mdCtx.lineWidth = 6;
        mdCtx.strokeRect(3, 3, 506, 186);
        // Khung phào chỉ nổi bên trong yếm bàn
        mdCtx.strokeStyle = '#754834';
        mdCtx.lineWidth = 8;
        mdCtx.strokeRect(48, 36, 416, 108);
        mdCtx.strokeStyle = '#111317';
        mdCtx.lineWidth = 3;
        mdCtx.strokeRect(44, 32, 424, 116);
        mdCtx.strokeRect(54, 42, 404, 96);

        const modestyMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(modestyCanvas), roughness: 0.42 });
        const centerPedestal = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.20, 0.24),
          [vpdWalnutPanelMat, vpdWalnutPanelMat, vpdWalnutDarkMat, vpdWalnutDarkMat, modestyMat, vpdWalnutPanelMat]
        );
        centerPedestal.position.set(0, 0.105, 0);
        centerPedestal.castShadow = true;
        tableGroup.add(centerPedestal);

        // 2 Cột chân trụ Inox bạc sáng (#c8d0d8) ốp hai bên đầu yếm bàn
        [-0.365, 0.365].forEach(lx => {
          const chromeCol = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.205, 16), vpdChromeLegMat);
          chromeCol.position.set(lx, 0.105, 0.10);
          chromeCol.castShadow = true;
          const chromeColBack = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.205, 16), vpdChromeLegMat);
          chromeColBack.position.set(lx, 0.105, -0.10);
          tableGroup.add(chromeCol, chromeColBack);
        });

        // 4. Các Vật Dụng Trên Mặt Bàn Họp:
        // - Bảng tên gỗ chữ A "VĂN PHÒNG ĐOÀN" có chấm huy hiệu đỏ cam ở chính giữa mép trước
        const plateCanvas = document.createElement('canvas');
        plateCanvas.width = 256;
        plateCanvas.height = 96;
        const plCtx = plateCanvas.getContext('2d');
        plCtx.fillStyle = '#6e422c';
        plCtx.fillRect(0, 0, 256, 96);
        plCtx.strokeStyle = '#c89d7c';
        plCtx.lineWidth = 6;
        plCtx.strokeRect(4, 4, 248, 88);
        // Huy hiệu tròn đỏ cam trên đỉnh bảng tên
        plCtx.fillStyle = '#ea580c';
        plCtx.beginPath(); plCtx.arc(128, 26, 11, 0, Math.PI * 2); plCtx.fill();
        plCtx.fillStyle = '#ffffff';
        plCtx.font = '900 24px Inter, sans-serif';
        plCtx.textAlign = 'center';
        plCtx.fillText('VĂN PHÒNG ĐOÀN', 128, 70);

        const namePlateMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.048, 0.028),
          [
            vpdWalnutDarkMat, vpdWalnutDarkMat, vpdWalnutDarkMat, vpdWalnutDarkMat,
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(plateCanvas) }),
            vpdWalnutDarkMat
          ]
        );
        namePlateMesh.position.set(0, 0.26, 0.18);
        namePlateMesh.rotation.x = -0.15;
        tableGroup.add(namePlateMesh);

        // - Hộp gỗ cắm bút đặt ở tâm bàn (giữa tấm lót xám)
        const penBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.045), vpdWalnutPanelMat);
        penBox.position.set(0, 0.262, -0.01);
        // Bút bi xanh & thước cắm trong hộp
        [-0.035, 0.035].forEach((px, idx) => {
          const pen = new THREE.Mesh(
            new THREE.CylinderGeometry(0.004, 0.004, 0.045, 8),
            new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xfacc15 : 0x2563eb })
          );
          pen.position.set(px, 0.295, -0.01);
          pen.rotation.z = idx === 0 ? 0.12 : -0.15;
          tableGroup.add(pen);
        });
        tableGroup.add(penBox);

        // - Cuốn sổ tay trắng đang mở kèm cây bút đặt bên phải bảng tên
        const openNotebook = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.012, 0.085),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
        );
        openNotebook.position.set(0.15, 0.242, 0.16);
        openNotebook.rotation.y = -0.28;
        const spineLine = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.014, 0.085), vpdBlackLineMat);
        spineLine.position.copy(openNotebook.position);
        spineLine.rotation.copy(openNotebook.rotation);
        tableGroup.add(openNotebook, spineLine);

        // - Xấp thẻ/tài liệu màu trắng-xanh dương đặt bên trái bảng tên
        const booklet = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.01, 0.065),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
        );
        booklet.position.set(-0.18, 0.241, 0.16);
        booklet.rotation.y = 0.35;
        tableGroup.add(booklet);

        // - Bốn Chiếc Laptop Màu Xám Bạc Đặt Trên Bàn:
        //   + 2 chiếc phía trước (trái & phải): mở màn hình hướng vào trong, hiển thị trang văn bản & biểu đồ
        //   + 2 chiếc phía sau (trái & phải): quay mặt lưng xám bạc có logo quả táo trắng ra phía người xem
        const lapScreenCanvas = document.createElement('canvas');
        lapScreenCanvas.width = 128;
        lapScreenCanvas.height = 96;
        const lsCtx = lapScreenCanvas.getContext('2d');
        lsCtx.fillStyle = '#f8fafc';
        lsCtx.fillRect(0, 0, 128, 96);
        lsCtx.strokeStyle = '#1e293b';
        lsCtx.lineWidth = 6;
        lsCtx.strokeRect(3, 3, 122, 90);
        lsCtx.fillStyle = '#2563eb';
        lsCtx.fillRect(14, 14, 42, 68);
        lsCtx.fillStyle = '#64748b';
        [20, 34, 48, 62, 74].forEach(ly => lsCtx.fillRect(66, ly, 46, 6));
        const lapScreenMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lapScreenCanvas) });

        const lapBackCanvas = document.createElement('canvas');
        lapBackCanvas.width = 128;
        lapBackCanvas.height = 96;
        const lbCtx = lapBackCanvas.getContext('2d');
        lbCtx.fillStyle = '#8e96a0';
        lbCtx.fillRect(0, 0, 128, 96);
        lbCtx.strokeStyle = '#111317';
        lbCtx.lineWidth = 6;
        lbCtx.strokeRect(3, 3, 122, 90);
        lbCtx.fillStyle = '#e2e8f0';
        lbCtx.beginPath(); lbCtx.arc(64, 48, 10, 0, Math.PI * 2); lbCtx.fill();
        const lapBackMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lapBackCanvas) });

        function addConferenceLaptop(lx, lz, rotY, isFrontRow) {
          const lapGrp = new THREE.Group();
          lapGrp.position.set(lx, 0.238, lz);
          lapGrp.rotation.y = rotY;

          // Thân bàn phím xám + bàn di chuột
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.01, 0.10), vpdLaptopSilverMat);
          const kbPatch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.055), vpdChairDarkMat);
          kbPatch.position.set(0, 0.001, -0.01);
          lapGrp.add(base, kbPatch);

          // Màn hình mở nghiêng
          const screenMaterials = isFrontRow
            ? [vpdLaptopSilverMat, vpdLaptopSilverMat, vpdLaptopSilverMat, vpdLaptopSilverMat, lapScreenMat, lapBackMat]
            : [vpdLaptopSilverMat, vpdLaptopSilverMat, vpdLaptopSilverMat, vpdLaptopSilverMat, lapBackMat, lapScreenMat];

          const lid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.105, 0.01), screenMaterials);
          lid.position.set(0, 0.052, isFrontRow ? -0.048 : 0.048);
          lid.rotation.x = isFrontRow ? -0.28 : 0.28;
          lapGrp.add(lid);

          tableGroup.add(lapGrp);
        }

        // 2 Laptop hàng trước (quay màn hình về phía người xem/vào bàn) & 2 Laptop hàng sau (quay lưng về phía người xem)
        addConferenceLaptop(-0.28, 0.08, 0.52, true);
        addConferenceLaptop(0.32,  0.08, -0.52, true);
        addConferenceLaptop(-0.16, -0.11, 0.22, false);
        addConferenceLaptop(0.18,  -0.11, -0.22, false);

        bld.add(tableGroup);

        // 5. Bốn Ghế Xoay Văn Phòng Bọc Lưới Đen Xám (#2b3038) Có Tay Vịn Cong & Chân Sao 5 Nhánh Bánh Xe (Không lấy nhân vật)
        // - 2 ghế ở hai đầu bàn trái & phải
        // - 2 ghế ở phía sau bàn trái & phải
        function createExecutiveSwivelChair(cx, cz, rotY) {
          const chGrp = new THREE.Group();
          chGrp.position.set(cx, 0.08, cz);
          chGrp.rotation.y = rotY;

          // Trụ ben thủy lực & Chân sao 5 nhánh có bánh xe đen
          const centerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.11, 10), vpdBlackLineMat);
          centerPost.position.y = 0.06;
          chGrp.add(centerPost);

          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const legBar = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.095), vpdBlackLineMat);
            legBar.position.set(Math.sin(a) * 0.042, 0.018, Math.cos(a) * 0.042);
            legBar.rotation.y = a;
            const caster = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), vpdBlackLineMat);
            caster.position.set(Math.sin(a) * 0.082, 0.01, Math.cos(a) * 0.082);
            chGrp.add(legBar, caster);
          }

          // Đệm ngồi dày màu đen xám
          const seatPad = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.038, 0.16), vpdChairDarkMat);
          seatPad.position.y = 0.125;
          seatPad.castShadow = true;

          // Lưng ghế cao hơi vòm có mặt lưới xám đen (#3d434d)
          const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.25, 0.032), vpdChairDarkMat);
          backFrame.position.set(0, 0.265, -0.068);
          backFrame.rotation.x = -0.08;
          backFrame.castShadow = true;

          const backMeshPad = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.21, 0.036), vpdChairMeshMat);
          backMeshPad.position.copy(backFrame.position);
          backMeshPad.rotation.copy(backFrame.rotation);

          // 2 Tay vịn cong màu đen hai bên
          [-0.088, 0.088].forEach(ax => {
            const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.12), vpdBlackLineMat);
            armTop.position.set(ax, 0.195, -0.01);
            const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.07, 0.02), vpdBlackLineMat);
            armPost.position.set(ax, 0.16, 0.03);
            chGrp.add(armTop, armPost);
          });

          chGrp.add(seatPad, backFrame, backMeshPad);
          bld.add(chGrp);
        }

        // 2 ghế ở hai đầu bàn (Trái & Phải) quay mặt vào bàn
        createExecutiveSwivelChair(-0.57, 0.08, Math.PI * 0.42);
        createExecutiveSwivelChair(0.57,  0.08, -Math.PI * 0.42);

        // 2 ghế ở phía sau bàn (Trái-sau & Phải-sau)
        createExecutiveSwivelChair(-0.28, -0.16, 0.15);
        createExecutiveSwivelChair(0.29,  -0.16, -0.15);
      } else if (tile.id === 37) {
        // NHÀ XE (Nhà xe.png): Chuẩn bảng màu nhựa đường xám xanh, tường rào nâu ấm, mái vòm khung sắt đỏ võng sóng, dàn xe máy chi tiết, hàng cây vỉa hè phải & 3 rào chắn chữ U vàng
        const nxAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x8b9aa3, roughness: 0.52 });
        const nxWallTaupeMat = new THREE.MeshStandardMaterial({ color: 0x968371, roughness: 0.5 });
        const nxWallPillarMat = new THREE.MeshStandardMaterial({ color: 0x7e6d5d, roughness: 0.52 });
        const nxRedFrameMat = new THREE.MeshStandardMaterial({ color: 0xc8372d, roughness: 0.38, metalness: 0.18 });
        const nxRedDarkMat = new THREE.MeshStandardMaterial({ color: 0x8f221b, roughness: 0.45, metalness: 0.15 });
        const nxYellowBarrierMat = new THREE.MeshStandardMaterial({ color: 0xebba16, roughness: 0.34, metalness: 0.15 });
        const nxLeafBrightMat = new THREE.MeshStandardMaterial({ color: 0x62ab35, roughness: 0.46 });
        const nxLeafDarkMat = new THREE.MeshStandardMaterial({ color: 0x438220, roughness: 0.5 });
        const nxTrunkBrownMat = new THREE.MeshStandardMaterial({ color: 0x7a593e, roughness: 0.55 });
        const nxCurbGreyMat = new THREE.MeshStandardMaterial({ color: 0xa6b2ba, roughness: 0.48 });
        const nxPoleGreyMat = new THREE.MeshStandardMaterial({ color: 0x8d99a3, metalness: 0.35, roughness: 0.38 });
        const nxBlackLineMat = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.5 });

        // 1. Mặt sân nhựa đường màu xám xanh lạnh (#8b9aa3) có vệt bóng đổ tối dưới dàn xe máy
        const lotCanvas = document.createElement('canvas');
        lotCanvas.width = 512;
        lotCanvas.height = 384;
        const ltCtx = lotCanvas.getContext('2d');
        ltCtx.fillStyle = '#8b9aa3';
        ltCtx.fillRect(0, 0, 512, 384);

        // Vệt bóng đổ sẫm màu dưới dãy xe máy kéo dài từ trái-trước về giữa-sau
        ltCtx.fillStyle = 'rgba(20, 26, 32, 0.32)';
        ltCtx.beginPath();
        ltCtx.moveTo(25, 295);
        ltCtx.lineTo(365, 65);
        ltCtx.lineTo(410, 85);
        ltCtx.lineTo(185, 325);
        ltCtx.closePath();
        ltCtx.fill();

        // Làn đường nội bộ nhỏ bên phải hàng cây vỉa hè
        ltCtx.fillStyle = '#7c8b94';
        ltCtx.beginPath();
        ltCtx.moveTo(415, 0);
        ltCtx.lineTo(512, 0);
        ltCtx.lineTo(512, 384);
        ltCtx.lineTo(485, 384);
        ltCtx.closePath();
        ltCtx.fill();

        const lotFloor = new THREE.Mesh(
          new THREE.BoxGeometry(1.54, 0.08, 0.96),
          new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(lotCanvas), roughness: 0.5 })
        );
        lotFloor.position.y = 0.04;
        lotFloor.receiveShadow = true;
        bld.add(lotFloor);

        // 2. Tường Rào Bê Tông Màu Nâu Đất Ấm (#968371) Chạy Dọc Phía Sau-Trái + Trụ Tường & Lùm Cây Xanh + Cây Dừa Cao Phía Sau
        const wallGroup = new THREE.Group();
        // Đặt tường chạy chéo nhẹ theo phối cảnh từ góc trái-trước (-0.72, 0.08) về phía sau (0.22, -0.42)
        const wallLen = 1.08;
        const wallAngle = 0.46; // Hướng chéo hội tụ về sâu bên phải
        wallGroup.position.set(-0.25, 0.08, -0.18);
        wallGroup.rotation.y = wallAngle;

        const wallPanel = new THREE.Mesh(new THREE.BoxGeometry(wallLen, 0.25, 0.04), nxWallTaupeMat);
        wallPanel.position.y = 0.125;
        wallPanel.castShadow = true;
        const wallTopCoping = new THREE.Mesh(new THREE.BoxGeometry(wallLen + 0.02, 0.022, 0.052), nxWallPillarMat);
        wallTopCoping.position.y = 0.255;
        wallGroup.add(wallPanel, wallTopCoping);

        // Các trụ tường rào nhô nhẹ dọc theo bức tường
        [-0.48, -0.16, 0.16, 0.48].forEach(px => {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.058), nxWallPillarMat);
          pil.position.set(px, 0.14, 0);
          wallGroup.add(pil);
        });

        // Lùm cây xanh mướt nhô cao phía sau bức tường rào nâu
        for (let i = 0; i < 8; i++) {
          const bx = -0.48 + i * 0.135;
          const bushR = 0.085 + (i % 2) * 0.025;
          const bush = new THREE.Mesh(
            new THREE.SphereGeometry(bushR, 12, 12),
            i % 2 === 0 ? nxLeafBrightMat : nxLeafDarkMat
          );
          bush.scale.set(1.2, 1.1, 0.8);
          bush.position.set(bx, 0.28 + (i % 3) * 0.02, -0.05);
          wallGroup.add(bush);
        }

        // 3 Cây dừa / cọ cao vươn tán lá xòe phía sau tường rào (đúng chi tiết nền trời trong ảnh gốc)
        [
          { x: -0.22, h: 0.48, scale: 1.0 },
          { x:  0.10, h: 0.40, scale: 0.85 },
          { x:  0.38, h: 0.34, scale: 0.72 }
        ].forEach(palm => {
          const pGrp = new THREE.Group();
          pGrp.position.set(palm.x, 0.22, -0.07);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * palm.scale, 0.018 * palm.scale, palm.h, 8), nxTrunkBrownMat);
          trunk.position.y = palm.h / 2;
          pGrp.add(trunk);
          // 6 tàu lá dừa xòe cong quanh đỉnh thân
          for (let f = 0; f < 6; f++) {
            const a = (f / 6) * Math.PI * 2;
            const frond = new THREE.Mesh(new THREE.ConeGeometry(0.028 * palm.scale, 0.14 * palm.scale, 5), nxLeafBrightMat);
            frond.scale.set(1, 1, 0.3);
            frond.position.set(Math.cos(a) * 0.05 * palm.scale, palm.h, Math.sin(a) * 0.05 * palm.scale);
            frond.rotation.y = -a + Math.PI / 2;
            frond.rotation.x = 1.15;
            pGrp.add(frond);
          }
          wallGroup.add(pGrp);
        });

        // Cột đèn đường cao cần cong màu xám bạc & cột điện phía sau tường
        const streetPole = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.013, 0.68, 10), nxPoleGreyMat);
        streetPole.position.set(-0.04, 0.34, -0.03);
        const streetArm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), nxPoleGreyMat);
        streetArm.position.set(0.02, 0.68, 0.01);
        streetArm.rotation.z = -0.95;
        const streetLampHead = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.020, 0.028), nxCurbGreyMat);
        streetLampHead.position.set(0.08, 0.72, 0.02);
        streetLampHead.rotation.z = 0.25;
        wallGroup.add(streetPole, streetArm, streetLampHead);

        bld.add(wallGroup);

        // 3. Hệ Mái Vòm Nhà Xe Khung Sắt Đỏ Gạch (#c8372d) Kèm Dải Tấm Lợp Uốn Võng Hình Máng Liên Tiếp:
        // Chạy song song phía trước tường rào, có hệ khung giàn hình thang phía trên và các tấm tôn đỏ uốn cong võng xuống từng nhịp
        const canopyGroup = new THREE.Group();
        canopyGroup.position.set(-0.20, 0.08, -0.08);
        canopyGroup.rotation.y = wallAngle;

        const canopyLen = 1.16;
        const canopyWidth = 0.36;
        const canopyHeight = 0.44;

        // Thanh dầm sắt đỏ chạy dọc trên cùng và thanh dầm dưới đỡ tấm lợp
        const topRailBeam = new THREE.Mesh(new THREE.BoxGeometry(canopyLen, 0.024, 0.024), nxRedFrameMat);
        topRailBeam.position.set(0, canopyHeight + 0.07, canopyWidth / 2);
        const lowerRailBeam = new THREE.Mesh(new THREE.BoxGeometry(canopyLen, 0.020, 0.024), nxRedFrameMat);
        lowerRailBeam.position.set(0, canopyHeight, canopyWidth / 2);
        const backRailBeam = new THREE.Mesh(new THREE.BoxGeometry(canopyLen, 0.022, 0.022), nxRedDarkMat);
        backRailBeam.position.set(0, canopyHeight - 0.02, -canopyWidth / 2);
        canopyGroup.add(topRailBeam, lowerRailBeam, backRailBeam);

        // Các cột chống sắt đỏ chính (trước & sau) kèm thanh chống ngắn nối giữa dầm trên và dầm dưới
        [-0.55, -0.18, 0.18, 0.55].forEach(px => {
          const frontPost = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, canopyHeight + 0.07, 10), nxRedFrameMat);
          frontPost.position.set(px, (canopyHeight + 0.07) / 2, canopyWidth / 2);
          frontPost.castShadow = true;
          const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, canopyHeight - 0.02, 10), nxRedDarkMat);
          backPost.position.set(px, (canopyHeight - 0.02) / 2, -canopyWidth / 2);
          canopyGroup.add(frontPost, backPost);
        });

        // 13 Nhịp Tấm Lợp Đỏ Uốn Võng Hình Máng Bán Nguyệt (Scalloped Red Awning Bays) đặc trưng nhất của ảnh Nhà xe.png
        const numBays = 13;
        const baySpan = canopyLen / numBays;
        for (let b = 0; b < numBays; b++) {
          const bx = -canopyLen / 2 + (b + 0.5) * baySpan;

          // Thanh chống ngắn nối giữa thanh giằng trên và thanh giằng dưới ở mỗi nhịp
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.014), nxRedFrameMat);
          strut.position.set(bx - baySpan / 2, canopyHeight + 0.035, canopyWidth / 2);
          canopyGroup.add(strut);

          // Máng lợp uốn võng nửa hình trụ chạy từ trước ra sau mái nhà xe
          const scallopShell = new THREE.Mesh(
            new THREE.CylinderGeometry(baySpan * 0.52, baySpan * 0.52, canopyWidth + 0.04, 14, 1, false, Math.PI * 0.5, Math.PI),
            b % 2 === 0 ? nxRedFrameMat : nxRedDarkMat
          );
          scallopShell.rotation.x = Math.PI / 2;
          scallopShell.scale.set(1.0, 1.0, 0.55);
          scallopShell.position.set(bx, canopyHeight - 0.005, 0);
          scallopShell.castShadow = true;
          canopyGroup.add(scallopShell);
        }

        bld.add(canopyGroup);

        // 4. Dàn Xe Máy Tay Ga & Xe Số Đậu Xếp Chéo Dày Đặc Dưới Mái Che:
        // Đúng màu sắc trong ảnh gốc: Xe tay ga đen/xám quay đuôi ở bìa trái, Xe tay ga xám bạc lớn, Xe số Đỏ-Đen nổi bật ở tiền cảnh, Xe Xanh dương đậm, Xe Xanh da trời nhạt, cùng hàng xe đen/xám/đỏ nối đuôi nhau về phía cuối nhà xe
        function createMotorbikeUnit(colorHex, accentHex, scale = 1.0, isFacingAway = false) {
          const bike = new THREE.Group();
          bike.scale.set(scale, scale, scale);

          const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34, metalness: 0.15 });
          const trimMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.42 });
          const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.55 });
          const rimMat = new THREE.MeshStandardMaterial({ color: 0x6c757d, metalness: 0.45, roughness: 0.35 });
          const plateMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });

          // 2 Bánh xe trước & sau (Lốp đen + Mâm xám)
          [-0.085, 0.085].forEach(wz => {
            const tire = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.013, 10, 18), tireMat);
            tire.rotation.y = Math.PI / 2;
            tire.position.set(0, 0.048, wz);
            const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), rimMat);
            rim.rotation.z = Math.PI / 2;
            rim.position.set(0, 0.048, wz);
            bike.add(tire, rim);
          });

          // Thân xe sau (Rear fairing) & Yên xe đen nhám
          const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.12), bodyMat);
          rearBody.position.set(0, 0.095, -0.04);
          rearBody.rotation.x = 0.18;

          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.022, 0.11), tireMat);
          seat.position.set(0, 0.125, -0.035);
          seat.rotation.x = 0.12;

          // Sàn để chân & Yếm trước (Front leg shield) + Mặt nạ đầu xe
          const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.020, 0.08), trimMat);
          floorboard.position.set(0, 0.062, 0.02);

          const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.105, 0.042), bodyMat);
          frontShield.position.set(0, 0.115, 0.065);
          frontShield.rotation.x = -0.22;

          const frontMudguard = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.024, 0.048), bodyMat);
          frontMudguard.position.set(0, 0.082, 0.088);
          frontMudguard.rotation.x = 0.35;

          // Cụm đầu đèn & Ghi-đông tay lái + 2 Gương chiếu hậu
          const headlightPod = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.032, 0.036), bodyMat);
          headlightPod.position.set(0, 0.175, 0.052);
          const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 8), tireMat);
          handlebar.rotation.z = Math.PI / 2;
          handlebar.position.set(0, 0.178, 0.048);

          [-0.048, 0.048].forEach(mx => {
            const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.035, 6), tireMat);
            mirrorStem.position.set(mx, 0.198, 0.048);
            mirrorStem.rotation.z = mx > 0 ? -0.35 : 0.35;
            const mirrorHead = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), nxCurbGreyMat);
            mirrorHead.scale.set(1.2, 0.7, 0.5);
            mirrorHead.position.set(mx * 1.18, 0.212, 0.048);
            bike.add(mirrorStem, mirrorHead);
          });

          // Ống pô (Exhaust pipe) bên hông phải & Biển số trắng + Đèn hậu đỏ ở đuôi xe
          const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.09, 10), trimMat);
          exhaust.rotation.x = Math.PI / 2 - 0.18;
          exhaust.position.set(0.032, 0.058, -0.055);

          const licensePlate = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.005), plateMat);
          licensePlate.position.set(0, 0.075, -0.105);
          licensePlate.rotation.x = 0.25;

          const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.008), nxRedFrameMat);
          tailLight.position.set(0, 0.105, -0.102);

          bike.add(rearBody, seat, floorboard, frontShield, frontMudguard, headlightPod, handlebar, exhaust, licensePlate, tailLight);

          if (isFacingAway) {
            bike.rotation.y = Math.PI;
          }
          return bike;
        }

        // Bố trí 10 xe máy dọc theo nhà xe từ tiền cảnh trái-trước thu nhỏ dần theo phối cảnh về phía sau
        const bikeLineup = [
          // 1. Xe tay ga màu đen-xám ngoài cùng bên trái
          { x: -0.58, z: 0.06, rotY: 2.35, col: 0x3b4248, acc: 0x94a3b8, s: 1.05 },
          // 2. Xe tay ga lớn màu xám bạc (#8c969e) ở tiền cảnh trái
          { x: -0.43, z: 0.08, rotY: 2.15, col: 0x8c969e, acc: 0x2b3036, s: 1.18 },
          // 3. Xe số màu Đỏ - Đen (#c8372d) nổi bật nhất ở chính diện tiền cảnh
          { x: -0.26, z: 0.09, rotY: 1.95, col: 0xc8372d, acc: 0x94a3b8, s: 1.16 },
          // 4. Xe màu Xanh dương đậm (#1d3587) xen giữa
          { x: -0.21, z: -0.02, rotY: 2.05, col: 0x1d3587, acc: 0x1e242b, s: 1.08 },
          // 5. Xe màu Xanh da trời nhạt (#8ab4cc) kế bên
          { x: -0.11, z: -0.05, rotY: 2.02, col: 0x8ab4cc, acc: 0x262b30, s: 1.05 },
          // 6..10. Chuỗi xe đen, xám, nâu đỏ, xanh dương nối dài về phía cuối nhà xe
          { x: -0.02, z: -0.10, rotY: 2.02, col: 0x2b3036, acc: 0x4b5563, s: 0.98 },
          { x:  0.07, z: -0.15, rotY: 2.02, col: 0x374151, acc: 0x9ca3af, s: 0.92 },
          { x:  0.15, z: -0.20, rotY: 2.02, col: 0x7c2d12, acc: 0x1f2937, s: 0.86 },
          { x:  0.23, z: -0.25, rotY: 2.02, col: 0x1d4ed8, acc: 0x1f2937, s: 0.80 },
          { x:  0.30, z: -0.30, rotY: 2.02, col: 0xb91c1c, acc: 0x1f2937, s: 0.74 }
        ];

        bikeLineup.forEach(b => {
          const bikeMesh = createMotorbikeUnit(b.col, b.acc, b.s);
          bikeMesh.position.set(b.x, 0.08, b.z);
          bikeMesh.rotation.y = b.rotY;
          bld.add(bikeMesh);
        });

        // 5. Dải Phân Cách Vỉa Hè Bên Phải: Bồn Đá Xám + Luống Cây Bụi Cắt Tỉa Vuông Vắn (#62ab35) + Hàng 4 Cây Bóng Mát Thân Nâu Tán Tròn
        const rightVergeGroup = new THREE.Group();
        rightVergeGroup.position.set(0.56, 0.08, 0.0);
        rightVergeGroup.rotation.y = 0.24;

        // Bó vỉa bê tông màu xám sáng (#a6b2ba)
        const curbBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.92), nxCurbGreyMat);
        curbBase.position.y = 0.018;
        rightVergeGroup.add(curbBase);

        // Luống cây bụi cắt tỉa vuông vắn màu xanh cốm (#62ab35) chạy dọc bồn vỉa hè
        const hedgeBox = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.095, 0.88), nxLeafBrightMat);
        hedgeBox.position.set(0, 0.075, 0);
        hedgeBox.castShadow = true;
        const hedgeSideShade = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.045, 0.882), nxLeafDarkMat);
        hedgeSideShade.position.set(0, 0.05, 0);
        rightVergeGroup.add(hedgeBox, hedgeSideShade);

        // Hàng 4 cây bóng mát thân nâu tán tròn xếp dọc theo luống cây bên phải (từ tiền cảnh nhỏ dần về hậu cảnh)
        [
          { z:  0.34, h: 0.42, r: 0.14 },
          { z:  0.10, h: 0.36, r: 0.12 },
          { z: -0.14, h: 0.30, r: 0.10 },
          { z: -0.34, h: 0.25, r: 0.085 }
        ].forEach(tr => {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, tr.h, 8), nxTrunkBrownMat);
          trunk.position.set(0.02, tr.h / 2 + 0.05, tr.z);
          trunk.castShadow = true;

          const mainFoliage = new THREE.Mesh(new THREE.SphereGeometry(tr.r, 14, 14), nxLeafBrightMat);
          mainFoliage.scale.set(0.95, 1.15, 0.95);
          mainFoliage.position.set(0.01, tr.h + 0.06, tr.z);
          mainFoliage.castShadow = true;

          const subFoliage = new THREE.Mesh(new THREE.SphereGeometry(tr.r * 0.78, 12, 12), nxLeafDarkMat);
          subFoliage.position.set(0.03, tr.h + 0.02, tr.z + tr.r * 0.35);

          rightVergeGroup.add(trunk, mainFoliage, subFoliage);
        });

        bld.add(rightVergeGroup);

        // 6. Ba Rào Chắn Chữ U Ống Thép Vàng Tươi (#ebba16) Có Chân Đế Ngang Gắn Ốc Đen Ở Tiền Cảnh Trái-Trước
        function createYellowUBarrier(bx, bz, width, height, rotY) {
          const barGrp = new THREE.Group();
          barGrp.position.set(bx, 0.08, bz);
          barGrp.rotation.y = rotY;

          const pipeR = 0.014;
          const halfW = width / 2;

          // Thanh ngang trên cùng & 2 ống chân đứng hai bên
          const topPipe = new THREE.Mesh(new THREE.CylinderGeometry(pipeR, pipeR, width, 12), nxYellowBarrierMat);
          topPipe.rotation.z = Math.PI / 2;
          topPipe.position.y = height;
          topPipe.castShadow = true;

          [-halfW, halfW].forEach(lx => {
            // Khúc bo góc tròn trên đỉnh
            const cornerJoint = new THREE.Mesh(new THREE.SphereGeometry(pipeR * 1.05, 10, 10), nxYellowBarrierMat);
            cornerJoint.position.set(lx, height, 0);

            // Ống trụ đứng
            const vertPipe = new THREE.Mesh(new THREE.CylinderGeometry(pipeR, pipeR, height, 12), nxYellowBarrierMat);
            vertPipe.position.set(lx, height / 2, 0);
            vertPipe.castShadow = true;

            // Thanh chân đế ngang chữ T dưới mặt đất + 2 chốt ốc đen ở hai đầu đế
            const footPlate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.11), nxYellowBarrierMat);
            footPlate.position.set(lx, 0.007, 0);
            // Ke tam giác tăng cứng ở chân trụ
            const gusset = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.04, 4), nxYellowBarrierMat);
            gusset.position.set(lx, 0.025, 0);

            [-0.04, 0.04].forEach(fz => {
              const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.018, 6), nxBlackLineMat);
              bolt.position.set(lx, 0.009, fz);
              barGrp.add(bolt);
            });

            barGrp.add(cornerJoint, vertPipe, footPlate, gusset);
          });

          barGrp.add(topPipe);
          bld.add(barGrp);
        }

        // Bố trí 3 rào chắn chữ U màu vàng nối tiếp nhau ở tiền cảnh theo đúng góc chụp của ảnh Nhà xe.png
        createYellowUBarrier(-0.64, 0.25, 0.20, 0.17, -0.38);
        createYellowUBarrier(-0.34, 0.33, 0.34, 0.17, -0.38);
        createYellowUBarrier(0.08,  0.41, 0.34, 0.16, -0.38);
      }

      return bld;
    }

    function placePrebuiltCampusModelsOnBoard() {
      if (window.preplacedBuildingsByTile) {
        Object.values(window.preplacedBuildingsByTile).forEach(m => boardGroup.remove(m));
      }
      window.preplacedBuildingsByTile = {};

      PREPLACED_MODEL_TILE_IDS.forEach((tileId) => {
        const tile = BOARD_TILES[tileId];
        if (!tile) return;
        const pos = getTilePosition(tileId);
        const holder = new THREE.Group();
        holder.position.set(pos.x, 0.36, pos.z);
        holder.rotation.y = pos.rotY;

        const campusModel = buildVKUCampus3DModel(tile);
        // Tắt bóng đổ của tất cả 28 tòa nhà/mô hình 3D trên bàn cờ để mặt bàn cờ trắng luôn sạch nét
        campusModel.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });
        campusModel.scale.set(1.50, 1.56, 1.50);
        campusModel.position.set(0, 0.06, -1.16);
        campusModel.rotation.y = 0;
        holder.add(campusModel);
        holder.userData = { campusModel };

        boardGroup.add(holder);
        window.preplacedBuildingsByTile[tileId] = holder;
      });
    }

    // =========================================================================
    // [KHÔNG ĐƯỢC XÓA / CRITICAL CORE]
    // 4 hàm lõi cuối scripts7.js: rebuildTileBuildings, handleCanvasClick,
    // renderDeedStatsHTML, showTileTooltip — xóa hoặc cắt cụt sẽ lỗi toàn game!
    // =========================================================================
    function rebuildTileBuildings(tileId, animateRise = false) {
      if (houseMeshesByTile[tileId]) {
        boardGroup.remove(houseMeshesByTile[tileId]);
        delete houseMeshesByTile[tileId];
      }
      const info = state.ownership[tileId];
      const preHolder = window.preplacedBuildingsByTile ? window.preplacedBuildingsByTile[tileId] : null;

      // Luôn giữ nguyên kích thước gốc của mô hình tòa nhà 3D dù chưa mua, đã mua hay nâng LV
      if (preHolder && preHolder.userData.campusModel) {
        preHolder.userData.campusModel.scale.set(1.50, 1.56, 1.50);
      }

      if (!info) {
        return;
      }

      const owner = state.players[info.ownerId];
      if (!owner) return;

      // Tính cấp độ: Mới mua (houses=0) => LV.1, nâng cấp (houses=1..5) => LV.2 .. LV.6
      const level = (info.houses || 0) + 1;
      const isUpgraded = !info.mortgaged && level > 1;
      const levelText = info.mortgaged ? 'THẾ CHẤP' : `LV.${level}`;
      const subText = info.mortgaged ? owner.name : (level === 6 ? `MAX • ${owner.name}` : owner.name);

      const pos = getTilePosition(tileId);
      const container = new THREE.Group();
      container.position.set(pos.x, 0.36, pos.z);
      container.rotation.y = pos.rotY;

      // Thanh màu chủ sở hữu sát mép ô đất
      const ownerBar = new THREE.Mesh(
        new THREE.BoxGeometry(2.90, 0.14, 0.28),
        new THREE.MeshStandardMaterial({ color: info.mortgaged ? 0x64748b : owner.hex, roughness: 0.35 })
      );
      ownerBar.position.set(0, 0.07, -1.12);
      container.add(ownerBar);

      // Nhãn số LV nổi phía trên tòa nhà (Sprite luôn quay về camera để đọc rõ LV.1..LV.6 từ mọi góc nhìn)
      const badgeTex = createLevelBadgeTexture(
        levelText,
        info.mortgaged ? '#475569' : owner.color,
        subText,
        isUpgraded
      );
      const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: true });
      const badgeSprite = new THREE.Sprite(badgeMat);
      const hasPreplacedModel = Boolean(preHolder);
      const baseBadgeW = isUpgraded ? 1.58 : 1.38;
      const baseBadgeH = isUpgraded ? 0.70 : 0.60;
      badgeSprite.scale.set(baseBadgeW, baseBadgeH, 1);
      badgeSprite.position.set(0, hasPreplacedModel ? 2.48 : 1.05, -0.95);
      container.add(badgeSprite);

      boardGroup.add(container);
      houseMeshesByTile[tileId] = container;

      // Khi vừa nâng cấp LV: chỉ làm hiệu ứng bật nảy nhẹ trên nhãn số LV (giữ nguyên kích thước mô hình tòa nhà!)
      if (animateRise) {
        const startTime = performance.now();
        const popDuration = 420;
        function animateBadgePop(now) {
          const t = Math.min(1, (now - startTime) / popDuration);
          const pop = 1 + Math.sin(t * Math.PI) * 0.32;
          badgeSprite.scale.set(baseBadgeW * pop, baseBadgeH * pop, 1);
          if (t < 1) {
            requestAnimationFrame(animateBadgePop);
          } else {
            badgeSprite.scale.set(baseBadgeW, baseBadgeH, 1);
          }
        }
        requestAnimationFrame(animateBadgePop);
      }
    }

    function handleCanvasClick(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      // 1. Kiểm tra nếu click trúng cọc bài Cơ Hội hoặc Khí Vận 3D ở giữa bàn cờ
      if (window.deck3DMeshes && window.deck3DMeshes.length > 0) {
        const deckHits = raycaster.intersectObjects(window.deck3DMeshes, false);
        if (deckHits.length > 0) {
          const deckType = deckHits[0].object.userData.deckType;
          sfxStep();
          openDrawer(deckType === 'chance' ? 'cards_chance' : 'cards_chest');
          return;
        }
      }

      // 2. Kiểm tra nếu click trúng các ô trên bàn cờ
      const hits = raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0) {
        const tileId = hits[0].object.userData.tileId;
        const tile = BOARD_TILES[tileId];
        // Nếu click vào ô Cơ Hội hoặc Khí Vận trên bàn cờ thì mở luôn danh sách thẻ tương ứng
        if (tile && tile.type === 'chance') {
          sfxStep();
          openDrawer('cards_chance');
          return;
        }
        if (tile && tile.type === 'chest') {
          sfxStep();
          openDrawer('cards_chest');
          return;
        }
        showTileTooltip(tileId);
      }
    }

    function renderDeedStatsHTML(tile) {
      const own = state.ownership[tile.id];
      const ownerName = own ? state.players[own.ownerId].name : 'Ngân hàng (Chưa có chủ)';
      const statusBadge = own && own.mortgaged ? '<span class="text-rose-400 font-bold">(ĐANG THẾ CHẤP)</span>' : '';
      const bldImg = BUILDING_IMAGES[tile.id]
        ? `<div class="mb-2 rounded-xl overflow-hidden border border-white/20 shadow-md"><img src="${BUILDING_IMAGES[tile.id]}" alt="${tile.name}" decoding="async" class="w-full h-28 object-cover max-w-full h-auto" /></div>`
        : '';

      if (tile.type === 'property') {
        const curLv = own ? (own.houses || 0) + 1 : 0;
        const activeRent = own && !own.mortgaged ? calculateExactRent(tile) : tile.rent[0];
        const lvRows = [
          { lv: 1, label: 'LV.1 (Mới mua)', val: tile.rent[0] },
          { lv: 2, label: 'LV.2 (+1 Cấp)', val: tile.rent[1] },
          { lv: 3, label: 'LV.3 (+2 Cấp)', val: tile.rent[2] },
          { lv: 4, label: 'LV.4 (+3 Cấp)', val: tile.rent[3] },
          { lv: 5, label: 'LV.5 (+4 Cấp)', val: tile.rent[4] },
          { lv: 6, label: 'LV.6 (Tối đa)', val: tile.rent[5] }
        ];
        return bldImg + `
          <div class="flex justify-between"><span>Giá mua đất:</span><strong class="text-amber-300">${formatMoney(tile.price)}</strong></div>
          <div class="flex justify-between"><span>Chủ sở hữu:</span><strong>${ownerName} ${statusBadge}</strong></div>
          ${own ? `
            <div class="flex justify-between"><span>Cấp độ hiện tại:</span><strong class="text-amber-300">${own.mortgaged ? 'Đang thế chấp' : `LV.${curLv} / 6`}</strong></div>
            <div class="flex justify-between"><span>Tiền thuê hiện tại:</span><strong class="text-emerald-300">${formatMoney(activeRent)}</strong></div>
          ` : ''}
          <div class="border-t border-white/15 my-1 pt-1 space-y-0.5 text-[11px]">
            ${lvRows.map(r => {
              const isCur = own && !own.mortgaged && curLv === r.lv;
              return `<div class="flex justify-between px-1.5 py-0.5 rounded ${isCur ? 'bg-emerald-500/20 text-emerald-300 font-black' : (r.lv === 6 ? 'text-emerald-300' : '')}">
                <span>${r.label}${isCur ? ' ◀ HIỆN TẠI' : ''}:</span>
                <strong>${formatMoney(r.val)}</strong>
              </div>`;
            }).join('')}
            <div class="flex justify-between text-amber-200 px-1.5"><span>Đủ bộ cùng màu (LV.1 x2):</span><strong>${formatMoney(tile.rent[0] * 2)}</strong></div>
          </div>
          <div class="border-t border-white/15 pt-1 text-[11px] space-y-0.5">
            <div class="flex justify-between"><span>CHI PHÍ NÂNG CẤP (+1 LV):</span><strong class="text-amber-300">${formatMoney(tile.houseCost)}</strong></div>
            <div class="flex justify-between"><span>GIÁ CẦM (Thế chấp):</span><span>${formatMoney(tile.mortgage)}</span></div>
          </div>
        `;
      }
      if (tile.type === 'station') {
        return bldImg + `
          <div class="flex justify-between"><span>Giá mua:</span><strong class="text-amber-300">${formatMoney(tile.price)}</strong></div>
          <div class="flex justify-between"><span>Chủ sở hữu:</span><strong>${ownerName} ${statusBadge}</strong></div>
          <div class="border-t border-white/15 my-1 pt-1 space-y-0.5 text-[11px]">
            <div class="flex justify-between"><span>Sở hữu 1 ô:</span><strong>$250</strong></div>
            <div class="flex justify-between"><span>Sở hữu 2 ô:</span><strong>$500</strong></div>
            <div class="flex justify-between"><span>Sở hữu 3 ô:</span><strong>$1 000</strong></div>
            <div class="flex justify-between text-emerald-300"><span>Sở hữu 4 ô:</span><strong>$2 000</strong></div>
            <div class="flex justify-between pt-1 border-t border-white/10"><span>GIÁ CẦM (Thế chấp):</span><span>$1 000</span></div>
          </div>
        `;
      }
      if (tile.type === 'utility') {
        return bldImg + `
          <div class="flex justify-between"><span>Giá mua:</span><strong class="text-amber-300">${formatMoney(tile.price)}</strong></div>
          <div class="flex justify-between"><span>Chủ sở hữu:</span><strong>${ownerName} ${statusBadge}</strong></div>
          <div class="border-t border-white/15 my-1 pt-1 space-y-1 text-[11px]">
            <div>• Sở hữu 1 ô: Tiền thuê <strong>gấp 40 lần</strong> số xúc xắc đi vào.</div>
            <div>• Sở hữu 2 ô: Tiền thuê <strong>gấp 100 lần</strong> số xúc xắc đi vào.</div>
            <div class="flex justify-between pt-1 border-t border-white/10"><span>GIÁ CẦM (Thế chấp):</span><span>$750</span></div>
          </div>
        `;
      }
      return `<p class="text-slate-200 leading-relaxed">${tile.desc || ''}</p>`;
    }

    function showTileTooltip(tileId) {
      const tile = BOARD_TILES[tileId];
      if (!tile) return;
      const box = document.getElementById('tile-tooltip');
      document.getElementById('tooltip-header').style.background = tile.color;
      document.getElementById('tooltip-title').textContent = tile.name;
      document.getElementById('tooltip-index').textContent = `Ô #${tile.id}`;
      document.getElementById('tooltip-region').textContent = tile.group;
      document.getElementById('tooltip-details').innerHTML = renderDeedStatsHTML(tile);
      box.classList.remove('hidden');
    }