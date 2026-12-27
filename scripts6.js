
    /********************************************************************
     * 6. 3D VINYL ART-TOY CHARACTER GENERATOR (MATCHING MOCKUP 1-4)
     ********************************************************************/
    function createChibiFaceTexture(charId) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const ctx = c.getContext('2d');

      // Matte warm peach vinyl skin tone (matching Mockup 1-4, no artificial pink blush circles)
      ctx.fillStyle = '#f0cbb8';
      ctx.fillRect(0, 0, 1024, 512);

      const cx = 512;
      const cy = 262;

      if (charId === 'vku') {
        // Mockup 1: Half-lidded deadpan white eyes (NO pupils!), flat upper eyelid, tiny horizontal mouth line
        [-68, 68].forEach((dx, idx) => {
          ctx.save();
          ctx.translate(cx + dx, cy - 22);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          
          ctx.moveTo(-46, -10);
          ctx.lineTo(46, -8);
          ctx.bezierCurveTo(46, 24, -46, 24, -46, -10);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 6.5;
          ctx.strokeStyle = '#18181b';
          ctx.stroke();

          // Flat upper eyelid crease & brow line
          ctx.lineWidth = 7.5;
          ctx.beginPath();
          ctx.moveTo(-48, -10);
          ctx.lineTo(48, -8);
          ctx.stroke();

          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(idx === 0 ? -42 : -36, -28);
          ctx.lineTo(idx === 0 ? 36 : 42, idx === 0 ? -22 : -28);
          ctx.stroke();
          ctx.restore();
        });

        // Tiny deadpan horizontal mouth line
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy + 74);
        ctx.lineTo(cx + 14, cy + 74);
        ctx.stroke();

      } else if (charId === 'noble') {
        // Mockup 2: Half-lidded smug white eyes (no pupils), wide white teeth grin with 1 GOLD TOOTH on upper-left + black beauty mole below lower-left lip
        [-68, 68].forEach((dx) => {
          ctx.save();
          ctx.translate(cx + dx, cy - 22);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-45, -10);
          ctx.lineTo(45, -8);
          ctx.bezierCurveTo(45, 22, -45, 22, -45, -10);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 6.5;
          ctx.strokeStyle = '#18181b';
          ctx.stroke();
          ctx.restore();
        });

        // Wide mischievous teeth grin
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cx - 68, cy + 42, 136, 54, 26);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.clip();

        // Prominent Gold Tooth on upper-left (just left of center, matching Mockup 2)
        const goldGrad = ctx.createLinearGradient(cx - 34, cy + 42, cx - 2, cy + 70);
        goldGrad.addColorStop(0, '#fef08a');
        goldGrad.addColorStop(0.5, '#eab308');
        goldGrad.addColorStop(1, '#a16207');
        ctx.fillStyle = goldGrad;
        ctx.fillRect(cx - 34, cy + 42, 34, 27);

        // Teeth grid lines
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx - 68, cy + 69);
        ctx.lineTo(cx + 68, cy + 69);
        [-34, 0, 34].forEach(tx => {
          ctx.moveTo(cx + tx, cy + 42);
          ctx.lineTo(cx + tx, cy + 96);
        });
        ctx.stroke();
        // Darker outline around the gold tooth
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx - 34, cy + 42, 34, 27);
        ctx.restore();

        // Subtle lip rim around grin
        ctx.strokeStyle = '#d6a992';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(cx - 68, cy + 42, 136, 54, 26);
        ctx.stroke();

        // Signature black beauty mark / mole under right side of lower lip (viewer's right, x = cx + 52)
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(cx + 50, cy + 106, 4.5, 0, Math.PI * 2);
        ctx.fill();

      } else if (charId === 'soccer') {
        // Mockup 3 (Messi): Wide-open shocked white arch eyes with tiny pinpoint black pupils + lower eye bags
        [-68, 68].forEach((dx) => {
          ctx.save();
          ctx.translate(cx + dx, cy - 26);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-46, 14);
          ctx.bezierCurveTo(-46, -32, 46, -32, 46, 14);
          ctx.quadraticCurveTo(0, 6, -46, 14);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 6.5;
          ctx.strokeStyle = '#18181b';
          ctx.stroke();

          // Tiny pinpoint black pupil in center
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(0, -4, 5.5, 0, Math.PI * 2);
          ctx.fill();

          // Subtle under-eye crease line
          ctx.strokeStyle = '#c89d88';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.quadraticCurveTo(0, 16, 36, 20);
          ctx.stroke();
          ctx.restore();
        });

        // Tall shocked vertical O-mouth with upper & lower white teeth and red/pink tongue
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cx - 28, cy + 28, 56, 92, 28);
        ctx.fillStyle = '#450a0a';
        ctx.fill();
        ctx.clip();

        // Upper teeth bar
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 28, cy + 28, 56, 16);
        // Pink-red rounded tongue inside mouth
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 82, 22, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#be123c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 60);
        ctx.lineTo(cx, cy + 98);
        ctx.stroke();
        // Lower teeth rim
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 28, cy + 108, 56, 14);
        ctx.restore();

        ctx.strokeStyle = '#b98b76';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(cx - 28, cy + 28, 56, 92, 28);
        ctx.stroke();

      } else if (charId === 'beach') {
        // Mockup 4: Eyes covered by 3D Wayfarer sunglasses; mouth is 3D sculpted puckered lips (subtle shading here)
        ctx.fillStyle = '#d5a792';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 64, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();

      } else if (charId === 'skater') {
        [-68, 68].forEach((dx, i) => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(cx + dx, cy - 22, 44, 26, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 6.5;
          ctx.strokeStyle = '#18181b';
          ctx.stroke();
          ctx.fillStyle = '#18181b';
          ctx.beginPath();
          ctx.arc(cx + dx + (i === 0 ? 12 : 16), cy - 24, 8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 62, 62, 32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 6.5;
        ctx.strokeStyle = '#18181b';
        ctx.stroke();

      } else if (charId === 'grad') {
        [-68, 68].forEach(dx => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(cx + dx, cy - 22, 44, 24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 6.5;
          ctx.strokeStyle = '#18181b';
          ctx.stroke();
          ctx.fillStyle = '#18181b';
          ctx.beginPath();
          ctx.arc(cx + dx, cy - 22, 8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(cx, cy + 54, 34, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    }

    function createChibiTorsoTexture(charId) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 1024;
      const ctx = c.getContext('2d');
      // Note: On LatheGeometry / Cylinder UV, u=0.5 (x=512) is the front center, and v=1 (y=0) is top neck, v=0 (y=1024) is bottom!
      const cx = 512;

      if (charId === 'vku') {
        // Mockup 1: Crisp white polo shirt (top 70%) + dark charcoal-navy rounded bottom pants (bottom 30%)
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 1024, 710);
        ctx.fillStyle = '#1e232a';
        ctx.fillRect(0, 710, 1024, 314);

        // Tricolor Polo Collar (Blue outer, Yellow mid, Red inner) around the neck
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(cx - 140, 26);
        ctx.lineTo(cx - 32, 165);
        ctx.lineTo(cx + 32, 165);
        ctx.lineTo(cx + 140, 26);
        ctx.stroke();

        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(cx - 122, 22);
        ctx.lineTo(cx - 26, 148);
        ctx.lineTo(cx + 26, 148);
        ctx.lineTo(cx + 122, 22);
        ctx.stroke();

        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(cx - 104, 18);
        ctx.lineTo(cx - 20, 132);
        ctx.lineTo(cx + 20, 132);
        ctx.lineTo(cx + 104, 18);
        ctx.stroke();

        // Red vertical 2-button placket
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(cx - 20, 125, 40, 145, 8);
        ctx.fill();
        // 2 white polo buttons
        ctx.fillStyle = '#ffffff';
        [168, 224].forEach(by => {
          ctx.beginPath();
          ctx.arc(cx, by, 8.5, 0, Math.PI * 2);
          ctx.fill();
        });

        // VKU Logo on left chest (viewer's right, cx + 65..165)
        ctx.font = '900 58px Inter, sans-serif';
        ctx.fillStyle = '#dc2626';
        ctx.fillText('V', cx + 56, 255);
        ctx.fillStyle = '#eab308';
        ctx.fillText('K', cx + 96, 255);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillText('U', cx + 138, 255);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx + 55, 272);
        ctx.quadraticCurveTo(cx + 115, 258, cx + 178, 272);
        ctx.stroke();

        // 3 Chevron Arrow Stripes along the lower shirt hem (Red -> Yellow -> Blue, matching Mockup 1)
        function drawChevronBar(xStart, xEnd, yPos, hBar, color) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(xStart, yPos);
          ctx.lineTo(xEnd - 18, yPos);
          ctx.lineTo(xEnd, yPos + hBar / 2);
          ctx.lineTo(xEnd - 18, yPos + hBar);
          ctx.lineTo(xStart, yPos + hBar);
          ctx.lineTo(xStart + 18, yPos + hBar / 2);
          ctx.closePath();
          ctx.fill();
        }
        drawChevronBar(cx - 260, cx - 95, 625, 36, '#dc2626');
        drawChevronBar(cx - 82,  cx + 78, 632, 36, '#eab308');
        drawChevronBar(cx + 92,  cx + 220, 632, 36, '#1d4ed8');

      } else if (charId === 'noble') {
        // Mockup 2: Matte black tuxedo coat + dark slate waistcoat + deep blue dress shirt + black/red striped tie + gold pocket watch
        ctx.fillStyle = '#1c2127';
        ctx.fillRect(0, 0, 1024, 1024);

        // Dark charcoal waistcoat center V-panel
        ctx.fillStyle = '#2d373c';
        ctx.beginPath();
        ctx.moveTo(cx - 155, 40);
        ctx.lineTo(cx + 155, 40);
        ctx.lineTo(cx + 140, 660);
        ctx.lineTo(cx + 55, 720);
        ctx.lineTo(cx, 665);
        ctx.lineTo(cx - 55, 720);
        ctx.lineTo(cx - 140, 660);
        ctx.closePath();
        ctx.fill();

        // Deep navy blue dress shirt V-neck & collar
        ctx.fillStyle = '#1e3a8a';
        ctx.beginPath();
        ctx.moveTo(cx - 105, 20);
        ctx.lineTo(cx + 105, 20);
        ctx.lineTo(cx, 255);
        ctx.closePath();
        ctx.fill();

        // Black & Red diagonal-striped necktie
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 24, 95);
        ctx.lineTo(cx + 24, 95);
        ctx.lineTo(cx + 32, 235);
        ctx.lineTo(cx, 275);
        ctx.lineTo(cx - 32, 235);
        ctx.closePath();
        ctx.fillStyle = '#18181b';
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 18;
        for (let ty = 80; ty < 290; ty += 42) {
          ctx.beginPath();
          ctx.moveTo(cx - 45, ty);
          ctx.lineTo(cx + 45, ty + 32);
          ctx.stroke();
        }
        ctx.restore();

        // Tuxedo coat lapels framing the waistcoat
        ctx.strokeStyle = '#11151a';
        ctx.lineWidth = 28;
        ctx.beginPath();
        ctx.moveTo(cx - 135, 40);
        ctx.lineTo(cx - 175, 260);
        ctx.lineTo(cx - 120, 480);
        ctx.moveTo(cx + 135, 40);
        ctx.lineTo(cx + 175, 260);
        ctx.lineTo(cx + 120, 480);
        ctx.stroke();

        // Waistcoat center seam & black buttons
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx, 275);
        ctx.lineTo(cx, 665);
        ctx.stroke();
        ctx.fillStyle = '#18181b';
        [365, 475, 585].forEach(by => {
          ctx.beginPath();
          ctx.arc(cx + 22, by, 14, 0, Math.PI * 2);
          ctx.fill();
        });

      } else if (charId === 'soccer') {
        // Mockup 3 (Messi Argentina #10): Sky-blue & white vertical stripes + Adidas + FIFA World Cup badge + 3-star AFA + Gold #10 + Navy shorts
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1024, 710);
        ctx.fillStyle = '#75bce6';
        for (let sx = 0; sx < 1024; sx += 128) {
          ctx.fillRect(sx + 32, 0, 64, 710);
        }
        // Center sky-blue stripe right behind FIFA badge & #10
        ctx.fillRect(cx - 34, 0, 68, 710);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 102, 0, 68, 710);
        ctx.fillRect(cx + 34, 0, 68, 710);
        ctx.fillStyle = '#75bce6';
        ctx.fillRect(cx - 170, 0, 68, 710);
        ctx.fillRect(cx + 102, 0, 68, 710);

        // Dark-navy shorts on lower 30%
        ctx.fillStyle = '#1e2530';
        ctx.fillRect(0, 710, 1024, 314);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 710);
        ctx.lineTo(1024, 710);
        ctx.stroke();

        // Black crew-neck collar rim
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 24;
        ctx.beginPath();
        ctx.arc(cx, 10, 120, 0.15, Math.PI - 0.15);
        ctx.stroke();

        // 1. Gold Adidas 3-stripe logo on right chest (viewer's left: cx - 115)
        ctx.fillStyle = '#eab308';
        [[-138, 250, 14, 24], [-118, 236, 14, 38], [-98, 220, 14, 54]].forEach(([bx, by, bw, bh]) => {
          ctx.save();
          ctx.translate(cx + bx, by);
          ctx.rotate(-0.22);
          ctx.fillRect(0, 0, bw, bh);
          ctx.restore();
        });

        // 2. Gold FIFA World Cup Champions Shield in center chest (cx, 235)
        ctx.fillStyle = '#d4af37';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(cx - 32, 185, 64, 84, [10, 10, 32, 32]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 16px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('FIFA', cx, 248);

        // 3. Gold 3-Star AFA Crest on left chest (viewer's right: cx + 115)
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(cx + 82, 195, 66, 78, [12, 12, 34, 34]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#eab308';
        ctx.font = '900 20px Inter, sans-serif';
        ctx.fillText('★★★', cx + 115, 186);
        ctx.fillStyle = '#18181b';
        ctx.font = '900 24px Inter, sans-serif';
        ctx.fillText('AFA', cx + 115, 242);

        // 4. Large Metallic Gold "10" with crisp dark outline on front belly
        ctx.font = '900 180px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 14;
        ctx.strokeText('10', cx, 465);
        ctx.fillStyle = '#d4af37';
        ctx.fillText('10', cx, 465);

      } else if (charId === 'beach') {
        // Mockup 4: Shirtless warm peach belly (top 54%) with subtle belly crease & navel + Red Spider-Man mask swim trunks (bottom 46%)
        ctx.fillStyle = '#f0cbb8';
        ctx.fillRect(0, 0, 1024, 550);

        // Soft sculpted belly crease arch & recessed navel shading
        ctx.strokeStyle = '#d5a792';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 150, 325);
        ctx.quadraticCurveTo(cx, 255, cx + 150, 325);
        ctx.stroke();

        ctx.fillStyle = '#c8967e';
        ctx.beginPath();
        ctx.ellipse(cx + 12, 435, 16, 22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bright Red Swim Trunks with Spider-Man Mask Medallions
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 550, 1024, 474);

        for (let row = 0; row < 4; row++) {
          const py = 605 + row * 105;
          for (let col = 0; col < 10; col++) {
            const px = 52 + col * 102 + (row % 2) * 48;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(((col + row) % 3 - 1) * 0.35);
            // Red circle with black border & web lines
            ctx.fillStyle = '#b91c1c';
            ctx.beginPath();
            ctx.arc(0, 0, 34, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 5;
            ctx.strokeStyle = '#18181b';
            ctx.stroke();
            // Web cross lines
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-34, 0); ctx.lineTo(34, 0);
            ctx.moveTo(0, -34); ctx.lineTo(0, 34);
            ctx.arc(0, 0, 18, 0, Math.PI * 2);
            ctx.stroke();
            // White angled Spider-Man eyes with black rims
            [-11, 11].forEach((ex, eIdx) => {
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.ellipse(ex, 4, 10, 6, eIdx === 0 ? 0.45 : -0.45, 0, Math.PI * 2);
              ctx.fill();
              ctx.lineWidth = 3.5;
              ctx.stroke();
            });
            ctx.restore();
          }
        }

      } else if (charId === 'skater') {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(cx - 120, 35);
        ctx.lineTo(cx, 195);
        ctx.lineTo(cx + 120, 35);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 54px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Skateboarding', cx, 350);
        ctx.font = '900 185px Inter, sans-serif';
        ctx.fillText('13', cx, 550);

      } else if (charId === 'grad') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx - 110, 120, 220, 860);
        ctx.lineWidth = 44;
        ctx.strokeStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(cx - 280, 160);
        ctx.lineTo(cx - 105, 290);
        ctx.moveTo(cx + 280, 160);
        ctx.lineTo(cx + 105, 290);
        ctx.stroke();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(cx, 120);
        ctx.lineTo(cx, 980);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    }

    function createPearTorsoGeometry() {
      // Custom LatheGeometry profile matching the plump armless pear/teardrop vinyl art-toy body in Mockup 1, 2, 3, 4
      const pts = [];
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps; // t=0 is bottom, t=1 is top neck
        const y = -0.58 + t * 1.16;
        let r;
        if (t < 0.28) {
          // Rounded dark pants / swim trunks bottom hemisphere
          const u = t / 0.28;
          r = Math.sin(u * (Math.PI / 2)) * 0.64;
        } else {
          // Smooth teardrop taper from wide low belly (r=0.64) up to narrow collar/shoulders (r=0.33)
          const u = (t - 0.28) / 0.72;
          r = 0.64 - Math.pow(u, 1.35) * 0.30;
        }
        pts.push(new THREE.Vector2(Math.max(0.01, r), y));
      }
      const geo = new THREE.LatheGeometry(pts, 36);
      geo.computeVertexNormals();
      return geo;
    }

    function buildCartoon3DCharacter(charId, ringHex = 0xfacc15) {
      const group = new THREE.Group();
      group.userData = { charId };

      const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0cbb8, roughness: 0.42, metalness: 0.02 });
      const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xd8a48e, roughness: 0.48 });
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.36, metalness: 0.08 });

      // 1. Colored Player Token Base Pedestal
      const basePedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.74, 0.12, 32),
        new THREE.MeshStandardMaterial({ color: ringHex, metalness: 0.35, roughness: 0.3 })
      );
      basePedestal.position.y = 0.06;
      basePedestal.castShadow = true;
      group.add(basePedestal);

      // 2. Sculpted Plump Pear-Shaped Chibi Torso (Armless for vku, soccer/Messi, beach, skater, grad)
      const torsoTex = createChibiTorsoTexture(charId);
      const torsoMat = new THREE.MeshStandardMaterial({ map: torsoTex, roughness: 0.42, metalness: 0.03 });
      const torso = new THREE.Mesh(createPearTorsoGeometry(), torsoMat);
      torso.scale.set(1.02, 1.04, 0.90);
      torso.position.y = 0.80;
      torso.rotation.y = Math.PI; // Align u=0.5 (cx=512) directly to +Z front
      torso.castShadow = true;
      torso.receiveShadow = true;
      group.add(torso);

      // Character-specific 3D Torso Sculpted Details
      if (charId === 'noble') {
        // Mockup 2: Sculpted 3D Black Tuxedo Coat Wings on left & right sides + 3D Gold Pocket Watch & Chain on front
        const coatMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.38 });
        [-0.50, 0.50].forEach((wx, idx) => {
          const wing = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), coatMat);
          wing.scale.set(0.62, 1.85, 1.25);
          wing.position.set(wx, 0.78, -0.02);
          wing.rotation.z = idx === 0 ? -0.26 : 0.26;
          wing.castShadow = true;
          group.add(wing);
        });

        // 3D Gold Pocket Watch & Chain on front waistcoat
        const goldWatchMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.65, roughness: 0.22 });
        const watchDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 20), goldWatchMat);
        watchDisc.rotation.x = Math.PI / 2;
        watchDisc.position.set(0.03, 0.64, 0.56);
        group.add(watchDisc);
        for (let c = 0; c < 7; c++) {
          const t = c / 6;
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), goldWatchMat);
          bead.position.set(-0.22 + t * 0.25, 0.66 + Math.sin(t * Math.PI) * 0.12, 0.57);
          group.add(bead);
        }
      }

      // 3. Sculpted Vinyl Chibi Head + 3D Nose + Recessed C-Ears + Lush Spiky Bangs & Crown Tufts
      const headGroup = new THREE.Group();
      headGroup.position.y = 1.66;

      const faceTex = createChibiFaceTexture(charId);
      const headMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 36, 32),
        new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42, metalness: 0.02 })
      );
      headMesh.scale.set(1.05, 0.96, 0.94);
      headMesh.rotation.y = -Math.PI / 2;
      headMesh.castShadow = true;
      headGroup.add(headMesh);

      // Real 3D Sculpted Peach Nose Bump (matching Mockup 1-4)
      const noseBump = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 16), skinMat);
      noseBump.scale.set(0.95, 0.85, 1.15);
      noseBump.position.set(0, -0.02, 0.50);
      headGroup.add(noseBump);

      // Sculpted 3D Puckered Lips for Mockup 4 ('beach')
      if (charId === 'beach') {
        const lipRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.028, 14, 24), skinMat);
        lipRing.scale.set(0.92, 1.18, 1.1);
        lipRing.position.set(0, -0.15, 0.49);
        headGroup.add(lipRing);
      }

      // Big Rounded 3D Ears with Recessed Inner Ear Cup (matching Mockup 1-4)
      [-0.55, 0.55].forEach(ex => {
        const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 20), skinMat);
        earOuter.scale.set(0.58, 1.02, 0.82);
        earOuter.position.set(ex, -0.05, 0);
        const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 16), innerEarMat);
        earInner.scale.set(0.45, 0.78, 0.65);
        earInner.position.set(ex + (ex > 0 ? -0.01 : 0.01), -0.05, 0.06);
        headGroup.add(earOuter, earInner);
      });

      // Lush Matte-Black Bowl-Cut Hair Dome + 11 Layered Forehead Bangs + Side Temple Locks + 8 Spiky Top Crown Tufts
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.58, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hairCap.scale.set(1.04, 1.0, 0.98);
      hairCap.position.y = 0.06;
      hairCap.castShadow = true;
      headGroup.add(hairCap);

      // 11 Dense Sculpted Forehead Bang Locks curving across the brow
      for (let b = -5; b <= 5; b++) {
        const norm = b / 5;
        const ang = norm * 0.78;
        const bangLen = 0.34 + (b % 2 === 0 ? 0.04 : 0);
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.095, bangLen, 10), hairMat);
        bang.scale.set(1.0, 1.0, 0.58);
        bang.position.set(
          Math.sin(ang) * 0.49,
          0.15 - Math.abs(norm) * 0.03,
          Math.cos(ang) * 0.47
        );
        bang.rotation.y = ang;
        bang.rotation.x = Math.PI * 0.90;
        bang.rotation.z = norm * -0.10;
        headGroup.add(bang);
      }

      // Side temple hair locks framing the ears
      [-0.52, 0.52].forEach((sx, idx) => {
        const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.32, 10), hairMat);
        sideLock.scale.set(0.65, 1.0, 0.95);
        sideLock.position.set(sx, 0.08, 0.18);
        sideLock.rotation.x = Math.PI * 0.94;
        sideLock.rotation.z = idx === 0 ? 0.14 : -0.14;
        headGroup.add(sideLock);
      });

      // Top Crown Spiky Hair Tufts (for all characters except those wearing a hat)
      if (charId !== 'noble' && charId !== 'grad') {
        const tuftSpecs = [
          [0, 0.62, 0.08, 0, 0.25],
          [-0.22, 0.58, 0.12, 0.42, 0.22],
          [0.22, 0.58, 0.12, -0.42, 0.22],
          [-0.36, 0.48, 0.04, 0.72, 0.15],
          [0.36, 0.48, 0.04, -0.72, 0.15],
          [-0.14, 0.61, -0.14, 0.32, -0.25],
          [0.14, 0.61, -0.14, -0.32, -0.25]
        ];
        tuftSpecs.forEach(([tx, ty, tz, rz, rx]) => {
          const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), hairMat);
          tuft.scale.set(1.0, 1.0, 0.62);
          tuft.position.set(tx, ty, tz);
          tuft.rotation.set(rx, 0, rz);
          headGroup.add(tuft);
        });
      }

      // 4. Character-Specific Head Accessories (Monocle + Top Hat with Bow, Wayfarer Sunglasses, Grad Cap)
      if (charId === 'noble') {
        // Mockup 2: 3D Gold Monocle over Left Eye (viewer's right, x = +0.19) + Hanging Gold Chain to Left Ear
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.7, roughness: 0.2 });
        const monocleRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 16, 32), goldMat);
        monocleRing.position.set(0.19, 0.01, 0.50);
        const monocleLoop = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.012, 10, 16), goldMat);
        monocleLoop.position.set(0.39, 0.01, 0.48);
        const monocleLens = new THREE.Mesh(
          new THREE.CircleGeometry(0.175, 24),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.28 })
        );
        monocleLens.position.set(0.19, 0.01, 0.505);
        headGroup.add(monocleRing, monocleLoop, monocleLens);

        // Hanging gold monocle chain looping down to the ear
        for (let ch = 0; ch < 8; ch++) {
          const t = ch / 7;
          const link = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), goldMat);
          link.position.set(
            0.39 + t * 0.12,
            0.01 - Math.sin(t * Math.PI) * 0.26 - t * 0.06,
            0.46 - t * 0.34
          );
          headGroup.add(link);
        }

        // Tall Matte-Black Top Hat with Curved Brim, Satin Band & 3D Black Bow on Right Side (viewer's left: x = -0.34)
        const hatMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.34, metalness: 0.08 });
        const bandMat = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.25 });
        const hatGroup = new THREE.Group();
        hatGroup.position.set(0, 0.42, 0);
        hatGroup.rotation.z = -0.04;

        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.065, 36), hatMat);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.43, 0.78, 36), hatMat);
        crown.position.y = 0.40;
        const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.44, 0.11, 36), bandMat);
        hatBand.position.y = 0.08;
        hatGroup.add(brim, crown, hatBand);

        // 3D Black Bow Tie on the Hatband (viewer's left: x = -0.32, z = 0.32)
        const bowGroup = new THREE.Group();
        bowGroup.position.set(-0.30, 0.10, 0.33);
        bowGroup.rotation.y = -0.65;
        const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), hatMat);
        const bowWingL = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 12), hatMat);
        bowWingL.rotation.z = -Math.PI / 2;
        bowWingL.position.x = -0.06;
        const bowWingR = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 12), hatMat);
        bowWingR.rotation.z = Math.PI / 2;
        bowWingR.position.x = 0.06;
        bowGroup.add(bowKnot, bowWingL, bowWingR);
        hatGroup.add(bowGroup);

        headGroup.add(hatGroup);

      } else if (charId === 'beach') {
        // Mockup 4: Thick Matte-Black Rectangular Wayfarer Sunglasses
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.28, metalness: 0.12 });
        const lensMat = new THREE.MeshStandardMaterial({ color: 0x090a0c, roughness: 0.18, metalness: 0.25 });
        [-0.22, 0.22].forEach((lx, idx) => {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.25, 0.08), frameMat);
          frame.position.set(lx, 0.01, 0.50);
          frame.rotation.z = idx === 0 ? 0.04 : -0.04;
          const lens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.19, 0.09), lensMat);
          lens.position.copy(frame.position);
          lens.rotation.copy(frame.rotation);
          headGroup.add(frame, lens);
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.08), frameMat);
        bridge.position.set(0, 0.06, 0.50);
        headGroup.add(bridge);

      } else if (charId === 'skater') {
        const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
        const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), tongueMat);
        tongue.scale.set(1.35, 0.7, 0.8);
        tongue.position.set(-0.18, -0.25, 0.52);
        tongue.rotation.z = 0.45;
        headGroup.add(tongue);

      } else if (charId === 'grad') {
        const capMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
        const skullCap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.36, 24), capMat);
        skullCap.position.y = 0.46;
        const boardTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 1.15), capMat);
        boardTop.position.y = 0.65;
        boardTop.rotation.y = Math.PI / 4;
        boardTop.rotation.z = -0.1;
        headGroup.add(skullCap, boardTop);
      }

      group.add(headGroup);

      // 5. Character-Specific Footwear / Feet & Props (matching Mockup 1, 2, 3, 4)
      if (charId === 'beach') {
        // Mockup 4: 2 Big Cute 3D Bare Feet with 5 Sculpted Toes Held Out in Front of the Red Swim Trunks
        [-0.27, 0.27].forEach((fx, idx) => {
          const isLeft = idx === 0;
          const footGroup = new THREE.Group();
          const sole = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 20), skinMat);
          sole.scale.set(0.82, 1.62, 0.52);
          footGroup.add(sole);

          // 5 Graduated Plump Toes (Big toe on inner side -> pinky toe on outer side)
          for (let t = 0; t < 5; t++) {
            const dir = isLeft ? 1 : -1; // t=0 is inner big toe
            const normT = (t - 2) * dir;
            const toeR = 0.056 - t * 0.0055;
            const toe = new THREE.Mesh(new THREE.SphereGeometry(toeR, 14, 14), skinMat);
            toe.position.set(
              normT * 0.062,
              0.28 - t * 0.022,
              0.03
            );
            footGroup.add(toe);
          }
          footGroup.position.set(fx, 0.44, 0.54);
          footGroup.rotation.z = isLeft ? 0.14 : -0.14;
          footGroup.rotation.x = -0.12;
          footGroup.castShadow = true;
          group.add(footGroup);
        });
      } else {
        const isNoble = charId === 'noble';
        const isSoccer = charId === 'soccer';
        const shoeColor = isNoble ? 0x14171c : 0xf8fafc;
        const shoeMat = new THREE.MeshStandardMaterial({
          color: shoeColor,
          roughness: isNoble ? 0.22 : 0.38,
          metalness: isNoble ? 0.18 : 0.02
        });
        const soleMat = new THREE.MeshStandardMaterial({
          color: isSoccer ? 0x6ec1e4 : (isNoble ? 0x090b0e : 0xf1f5f9),
          roughness: 0.4
        });

        [-0.26, 0.26].forEach(sx => {
          const shoeGroup = new THREE.Group();
          const shoeBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 20), shoeMat);
          shoeBody.scale.set(0.98, 0.72, 1.38);
          shoeBody.position.set(0, 0.20, 0.12);

          const shoeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.14, 18), shoeMat);
          shoeCollar.position.set(0, 0.28, 0.04);

          const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.07, 20), soleMat);
          sole.scale.set(1.0, 1.0, 1.35);
          sole.position.set(0, 0.11, 0.12);
          shoeGroup.add(shoeBody, shoeCollar, sole);

          if (isSoccer) {
            // Gold stripe accent & dark cleat studs on soccer boots (Mockup 3)
            const goldAccent = new THREE.Mesh(
              new THREE.BoxGeometry(0.32, 0.035, 0.36),
              new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.5, roughness: 0.3 })
            );
            goldAccent.position.set(0, 0.18, 0.18);
            shoeGroup.add(goldAccent);
          }

          shoeGroup.position.x = sx;
          shoeGroup.castShadow = true;
          group.add(shoeGroup);
        });
      }

      // 6. 3D Black-and-White Pentagon Soccer Ball beside Messi's left foot (Mockup 3)
      if (charId === 'soccer') {
        const ballCanvas = document.createElement('canvas');
        ballCanvas.width = 256;
        ballCanvas.height = 256;
        const bCtx = ballCanvas.getContext('2d');
        bCtx.fillStyle = '#f8fafc';
        bCtx.fillRect(0, 0, 256, 256);
        bCtx.fillStyle = '#18181b';
        bCtx.strokeStyle = '#cbd5e1';
        bCtx.lineWidth = 4;
        [[64, 64], [192, 64], [128, 128], [64, 192], [192, 192], [128, 24], [128, 232]].forEach(([px, py]) => {
          bCtx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = (k * 2 * Math.PI) / 5 - Math.PI / 2;
            const vx = px + Math.cos(a) * 28;
            const vy = py + Math.sin(a) * 28;
            if (k === 0) bCtx.moveTo(vx, vy);
            else bCtx.lineTo(vx, vy);
          }
          bCtx.closePath();
          bCtx.fill();
        });
        const ballTex = new THREE.CanvasTexture(ballCanvas);
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 24, 24),
          new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.35 })
        );
        ball.position.set(0.55, 0.34, 0.24);
        ball.castShadow = true;
        group.add(ball);
      }

      return group;
    }