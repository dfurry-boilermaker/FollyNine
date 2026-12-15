/* Dot Ponder motion adapted from github.com/lokidotdev/oxyn-frontend
MIT License

Copyright (c) 2026 oxyn contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
(() => {
    const byline = document.getElementById('atlas-byline');
    if (byline) {
        const photoCount = new Set(locations.flatMap(({ photos }) => photos)).size;
        byline.append(` · ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}`);
    }

    const canvas = document.querySelector('.earth');
    const ctx = canvas.getContext('2d');
    const sphere = document.querySelector('.sphere');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const rad = Math.PI / 180;
    const rows = landRows.map(([lat, count, indices]) => {
        const land = new Set(indices);
        const points = [];
        for (let i = 0; i < count; i++) {
            if (!land.has(i) && (i % 2 || Math.round(lat / 1.5) % 2)) continue;
            const angle = ((i + (lat % 3 ? .5 : 0)) / count * 360 - 180) * rad;
            points.push({ angle, land: land.has(i) });
        }
        return { lat, points, radius: Math.cos(lat * rad), y: Math.sin(lat * rad) };
    });
    let lon = -52, lat = 24, size, target, frame, start, selected = 2;
    const pins = [];
    const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
    const source = (id, full = false) => id === 'hero' ? 'images/american-flag-hero.webp'
        : full ? 'images/viewer/' + id + '.webp' : 'images/previews/' + id + '-480.webp';

    function draw(time) {
        frame = 0;
        if (target) {
            const t = reduced.matches ? 1 : Math.min(1, (time - target.time) / 740);
            const ease = t * t * (3 - 2 * t);
            lon = target.lon + target.dx * ease;
            lat = target.lat + target.dy * ease;
            if (t === 1) target = null;
        }
        const mid = size / 2;
        const radius = mid * .91;
        const tilt = lat * rad;
        const sin = Math.sin(tilt), cos = Math.cos(tilt);
        ctx.clearRect(0, 0, size, size);
        const shade = ctx.createRadialGradient(mid*.65, mid*.55, 0, mid, mid, radius);
        shade.addColorStop(0, '#fff');
        shade.addColorStop(.8, '#ebf4ff');
        shade.addColorStop(1, '#c5dafa');
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(mid, mid, radius, 0, 2*Math.PI);
        ctx.fill();
        ctx.fillStyle = '#174aa4';
        const animate = !sphere && !reduced.matches && visible;
        const phase = animate ? ((time - start) / 1000) % 6 : 0;
        for (const row of rows) {
            const t = clamp((phase - .6 - (84 - row.lat) * .009) / 1.8, 0, 1);
            const rotation = lon * rad + Math.PI * (1 - Math.cos(Math.PI*t));
            for (const point of row.points) {
                const angle = point.angle - rotation;
                const z = row.radius * Math.cos(angle);
                const depth = z*cos + row.y*sin;
                if (depth <= 0) continue;
                const x = mid + radius*row.radius*Math.sin(angle);
                const y = mid - radius*(row.y*cos - z*sin);
                ctx.globalAlpha = (point.land ? .95 : .2) * (.4 + .6*depth);
                ctx.beginPath();
                ctx.arc(x, y, radius * (point.land ? .009 : .005) * (.55 + depth*.45), 0, Math.PI*2);
                ctx.fill();
            }
        }
        ctx.globalAlpha = 1;
        if (sphere) positionPins(mid, radius, sin, cos);
        if (animate || target) redraw();
    }
    function redraw() {
        if (!frame) frame = requestAnimationFrame(draw);
    }

    function positionPins(mid, radius, sin, cos) {
        const used = [];
        const gap = clamp(innerWidth*.04,36,54);
        const order = locations.map((_,i) => i).sort((a,b) => (b===selected)-(a===selected));
        for (const i of order) {
            const place = locations[i], pin = pins[i];
            const angle = (place.lon-lon)*rad, phi = place.lat*rad;
            const z = Math.cos(phi)*Math.cos(angle);
            pin.hidden = z*cos + Math.sin(phi)*sin < .04;
            if (pin.hidden) continue;
            const anchorX = mid + radius*Math.cos(phi)*Math.sin(angle);
            const anchorY = mid - radius*(Math.sin(phi)*cos - z*sin);
            let x = anchorX, y = anchorY;
            // Fan nearby photographs out while keeping their geographic anchors fixed.
            for (let k = 0; k < 220; k++) {
                const distance = Math.sqrt(k)*gap*.36;
                x = clamp(anchorX + distance*Math.cos(k*2.4),gap/2,size-gap/2);
                y = clamp(anchorY + distance*Math.sin(k*2.4),gap/2,size-gap/2);
                if (used.every(p => Math.hypot(x-p.x,y-p.y) > gap+5)) break;
            }
            used.push({x,y});
            ctx.strokeStyle = '#174aa48c';
            ctx.beginPath();
            ctx.moveTo(anchorX,anchorY);
            ctx.lineTo(x,y);
            ctx.stroke();
            ctx.fillRect(anchorX-2,anchorY-2,4,4);
            pin.style.left = x+'px';
            pin.style.top = y+'px';
        }
    }

    let visible = true;
    if (sphere) {
        const get = id => document.getElementById(id);
        const strip = get('strip');
        const featured = get('featured');
        const lightbox = get('lightbox');
        let current;
        function showPhoto(index) {
            const ids = locations[selected].photos;
            current = ids[index];
            featured.src = source(current,true);
            featured.alt = captions[current === 'hero' ? 0 : current];
            get('caption').textContent = featured.alt;
            get('count').textContent = (index+1)+' / '+ids.length;
            Array.from(strip.children).forEach((button,i) => button.setAttribute('aria-pressed', String(index===i)));
            pins[selected].firstChild.src = source(current);
        }
        function visit(index, fly = true) {
            selected = (index + locations.length) % locations.length;
            const place = locations[selected];
            get('city').textContent = place.name;
            pins.forEach((pin,i) => pin.setAttribute('aria-pressed', String(i===selected)));
            strip.replaceChildren();
            place.photos.forEach((id,i) => {
                const button = document.createElement('button');
                const img = new Image();
                img.alt = captions[id === 'hero' ? 0 : id];
                img.src = source(id);
                button.append(img);
                button.onclick = () => showPhoto(i);
                strip.append(button);
            });
            strip.hidden = place.photos.length === 1;
            strip.scrollLeft = 0;
            showPhoto(0);
            if (fly) {
                target = { lon, lat, dx: ((place.lon-lon)%360+540)%360-180, dy: place.lat-lat, time: performance.now() };
            }
            redraw();
        }
        locations.forEach((place,index) => {
            const pin = document.createElement('button');
            pin.className = 'pin';
            pin.title = place.name;
            pin.setAttribute('aria-label',place.name);
            const img = new Image();
            img.src = source(place.photos[0]);
            img.alt = '';
            pin.append(img);
            pin.onclick = () => visit(index);
            pins.push(pin);
            sphere.append(pin);
        });
        get('feature').onclick = () => {
            get('large').src = source(current,true);
            get('large').alt = featured.alt;
            lightbox.showModal();
        };
        lightbox.addEventListener('keydown', event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const photos = locations[selected].photos;
            const direction = event.key === 'ArrowRight' ? 1 : -1;
            showPhoto((photos.indexOf(current) + direction + photos.length) % photos.length);
            get('large').src = source(current,true);
            get('large').alt = featured.alt;
        });
        get('close').onclick = () => lightbox.close();
        lightbox.onclick = event => { if (event.target === lightbox) lightbox.close(); };
        const globePanel = sphere.closest('.globe-panel');
        const globeToggle = globePanel.querySelector('.globe-toggle');
        const mobile = matchMedia('(max-width: 760px)');
        function setGlobeExpanded(expanded) {
            globePanel.classList.toggle('is-expanded', expanded);
            globeToggle.setAttribute('aria-expanded', String(expanded));
            globeToggle.textContent = expanded ? 'Minimize globe' : 'Expand globe';
        }
        globeToggle.onclick = () => setGlobeExpanded(!globePanel.classList.contains('is-expanded'));

        sphere.onkeydown = event => {
            if (event.target !== sphere) return;
            const turns = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] };
            const turn = turns[event.key];
            if (!turn) return;
            event.preventDefault();
            if (mobile.matches) setGlobeExpanded(true);
            target = null;
            lon += turn[0];
            lat = clamp(lat + turn[1], -80, 80);
            redraw();
        };

        let drag;
        sphere.onpointerdown = event => {
            if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
            if (mobile.matches && !globePanel.classList.contains('is-expanded')) {
                setGlobeExpanded(true);
                return;
            }
            target = null;
            drag = { x:event.clientX, y:event.clientY, lon, lat };
            sphere.setPointerCapture(event.pointerId);
        };
        sphere.onpointermove = event => {
            if (!drag || !sphere.hasPointerCapture(event.pointerId)) return;
            lon = drag.lon - (event.clientX-drag.x)*160/size;
            lat = clamp(drag.lat + (event.clientY-drag.y)*160/size,-80,80);
            redraw();
        };
        sphere.onlostpointercapture = () => { drag = null; };
        visit(selected,false);
    }
    start = performance.now();
    new ResizeObserver(resize).observe(canvas);
    function resize() {
        size = canvas.getBoundingClientRect().width;
        if (!size) return;
        const ratio = Math.min(devicePixelRatio,2);
        canvas.width = canvas.height = Math.round(size*ratio);
        ctx.setTransform(ratio,0,0,ratio,0,0);
        redraw();
    }
    resize();
    reduced.addEventListener('change',redraw);
    new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        if (visible) redraw();
    }).observe(canvas);
})();
