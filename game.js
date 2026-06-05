// 6 progressive "Baba Is You"-Levels mit verschiedenen Wort- und Elementmechaniken
const levels = [
    {
        name: "Level 1: Hallo Welt",
        map: [
            "#########",
            "#WIS..w.#",
            "#b....w.#",
            "#.....w.#",
            "#.....F.#",
            "#BIY..I.#",
            "#.....G.#",
            "#########"
        ]
    },
    {
        name: "Level 2: Regeln brechen",
        map: [
            "###########",
            "#BIY..b..w#",
            "#w...WIS.w#",
            "#w.......w#",
            "#wwwwwwwww#",
            "#w...f...w#",
            "#w...FIG.w#",
            "###########"
        ]
    },
    {
        name: "Level 3: Verwandlung",
        map: [
            "###########",
            "#BIY..FIGw#",
            "#b......wfw",
            "#.......wrw",
            "#.......www",
            "#..R.I..B.#",
            "#..W.I.S..#",
            "###########"
        ]
    },
    {
        name: "Level 4: Die Brücke",
        map: [
            "###########",
            "#BIY..o..f#",
            "#b....o.F.#",
            "#..r..o.I.#",
            "#..r..o.G.#",
            "#WIS..o...#",
            "#RIP..oOIX#",
            "###########"
        ]
    },
    {
        name: "Level 5: Schloss & Schlüssel",
        map: [
            "###########",
            "#BIY..w..f#",
            "#b....w.F.#",
            "#RI.U.w.I.#",
            "#..r..w.G.#",
            "#WIS..wWIT#",
            "#RIP..w...#",
            "###########"
        ]
    },
    {
        name: "Level 6: Keke hilft",
        map: [
            "###########",
            "#b.....w.f#",
            "#..BIY.w.F#",
            "#..K...w.I#",
            "#wwwwwwwwG#",
            "#k........#",
            "#...WIS...#",
            "###########"
        ]
    }
];

const charToType = {
    '#': 'wall',
    'b': 'baba',
    'k': 'keke',
    'w': 'wall',
    'r': 'rock',
    'f': 'flag',
    'o': 'water',
    'a': 'lava',
    
    // Nomen
    'B': 'text_baba',
    'K': 'text_keke',
    'W': 'text_wall',
    'R': 'text_rock',
    'F': 'text_flag',
    'O': 'text_water',
    'A': 'text_lava',
    
    // Verben
    'I': 'text_is',
    
    // Eigenschaften
    'Y': 'text_you',
    'G': 'text_win',
    'S': 'text_stop',
    'P': 'text_push',
    'D': 'text_defeat',
    'X': 'text_sink',
    'H': 'text_hot',
    'M': 'text_melt',
    'U': 'text_open',
    'T': 'text_shut'
};

const textBlockLabels = {
    'text_baba': 'BABA',
    'text_keke': 'KEKE',
    'text_wall': 'WALL',
    'text_rock': 'ROCK',
    'text_flag': 'FLAG',
    'text_water': 'WATER',
    'text_lava': 'LAVA',
    'text_is': 'IS',
    'text_you': 'YOU',
    'text_win': 'WIN',
    'text_stop': 'STOP',
    'text_push': 'PUSH',
    'text_defeat': 'DEFEAT',
    'text_sink': 'SINK',
    'text_hot': 'HOT',
    'text_melt': 'MELT',
    'text_open': 'OPEN',
    'text_shut': 'SHUT'
};

// Globale DOM Elemente
const board = document.getElementById('game-board');
const container = document.getElementById('game-container');
const overlay = document.getElementById('overlay');
const levelSelect = document.getElementById('level-select');
const levelNameEl = document.getElementById('current-level-name');

// Spiel-Zustand
let currentLevelIndex = 0;
let cols = 0;
let rows = 0;
let tileSize = 0;
let entityIdCounter = 0;

let entities = [];
let properties = {}; // Zuordnung Elementtyp -> Set aktiver Eigenschaften
let transformations = {}; // Zuordnung Elementtyp -> Elementtyp

let isAnimating = false;
let movingEntities = [];
let undoHistory = [];

// Kamera- & Interaktions-Status
let scale = 1.0;
let panX = 0;
let panY = 0;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;

// Dropdown mit Leveln befüllen
function buildLevelSelector() {
    levelSelect.innerHTML = '';
    levels.forEach((lvl, idx) => {
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = `Level ${idx + 1}`;
        levelSelect.appendChild(opt);
    });
    // Custom Level hinzufügen
    const opt = document.createElement('option');
    opt.value = 'custom';
    opt.textContent = 'Custom Level (Editor)';
    levelSelect.appendChild(opt);
}

function changeLevel(index) {
    if (index === 'custom') {
        currentLevelIndex = 'custom';
    } else {
        currentLevelIndex = parseInt(index);
    }
    initLevel();
    if (currentLevelIndex === 'custom' && !isEditorOpen) {
        toggleEditor();
    }
}

function nextLevel() {
    if (currentLevelIndex === 'custom') {
        currentLevelIndex = 0;
    } else {
        currentLevelIndex = (currentLevelIndex < levels.length - 1) ? currentLevelIndex + 1 : 0;
    }
    initLevel();
}

// Level-Initialisierung
function initLevel() {
    clearBoardState();
    loadLevelData();
    parseRules(); // Initialer Regel-Parse-Schritt
    resize(true); // "true" erzwingt die Kamera-Fokussierung
    
    // Editor UI synchronisieren
    if (currentLevelIndex === 'custom') {
        document.getElementById('editor-level-name').value = customLevelJSON.name;
        document.getElementById('editor-cols').value = customLevelJSON.cols;
        document.getElementById('editor-rows').value = customLevelJSON.rows;
        updateJSONTextArea();
    }
}

function clearBoardState() {
    board.innerHTML = '';
    overlay.classList.remove('visible');
    document.getElementById('stuck-warning').style.display = 'none';
    entities = [];
    movingEntities = [];
    undoHistory = [];
    entityIdCounter = 0;
}

function loadLevelData() {
    if (currentLevelIndex === 'custom') {
        levelNameEl.textContent = customLevelJSON.name;
        levelSelect.value = 'custom';
        cols = customLevelJSON.cols;
        rows = customLevelJSON.rows;

        customLevelJSON.entities.forEach(entData => {
            const el = createEntity(entData.type, entData.x, entData.y);
            entities.push({
                id: entityIdCounter++,
                type: entData.type,
                x: entData.x,
                y: entData.y,
                el
            });
        });
        return;
    }

    const currentLevel = levels[currentLevelIndex];
    levelNameEl.textContent = currentLevel.name;
    levelSelect.value = currentLevelIndex;

    cols = currentLevel.map[0].length;
    rows = currentLevel.map.length;

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            parseMapChar(currentLevel.map[y][x], x, y);
        }
    }
}

function parseMapChar(char, x, y) {
    if (char === ' ' || char === '.') return;

    const type = charToType[char];
    if (type) {
        const el = createEntity(type, x, y);
        entities.push({
            id: entityIdCounter++,
            type,
            x,
            y,
            el
        });
    }
}

function getEntityHTML(type) {
    if (type === 'baba' || type === 'keke') {
        return `<div class="eyes"><div class="eye"></div><div class="eye"></div></div>`;
    }
    if (type === 'flag') {
        return `<div class="flag-inner">🚩</div>`;
    }
    if (type.startsWith('text_')) {
        const label = textBlockLabels[type] || '';
        return `<span>${label}</span>`;
    }
    return '';
}

function createEntity(type, x, y) {
    const el = document.createElement('div');
    if (type.startsWith('text_')) {
        el.className = `entity text-block ${type}`;
    } else {
        el.className = `entity ${type}`;
    }
    el.innerHTML = getEntityHTML(type);
    board.appendChild(el);
    return el;
}

// Regel-Auswertung
function parseRules() {
    const validNouns = ['baba', 'keke', 'wall', 'rock', 'flag', 'water', 'lava'];
    properties = {};
    validNouns.forEach(noun => {
        properties[noun] = new Set();
    });
    transformations = {};

    // Gitter mit Textblöcken aufbauen
    const textGrid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => []));
    entities.forEach(ent => {
        if (ent.type.startsWith('text_')) {
            textGrid[ent.y][ent.x].push(ent);
        }
    });

    const activeRules = [];

    function checkAndAddRule(t1, t2, t3) {
        if (t2.type !== 'text_is') return;

        const subject = t1.type.replace('text_', '');
        const object = t3.type.replace('text_', '');

        if (!validNouns.includes(subject)) return;

        const validProperties = ['you', 'win', 'stop', 'push', 'sink', 'defeat', 'kill', 'hot', 'melt', 'open', 'shut'];
        if (validNouns.includes(object) || validProperties.includes(object)) {
            activeRules.push({ subject, object });
        }
    }

    // Horizontal scannen
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols - 2; x++) {
            const t1s = textGrid[y][x];
            const t2s = textGrid[y][x + 1];
            const t3s = textGrid[y][x + 2];
            if (t1s.length > 0 && t2s.length > 0 && t3s.length > 0) {
                t1s.forEach(t1 => {
                    t2s.forEach(t2 => {
                        t3s.forEach(t3 => {
                            checkAndAddRule(t1, t2, t3);
                        });
                    });
                });
            }
        }
    }

    // Vertikal scannen
    for (let x = 0; x < cols; x++) {
        for (let y = 0; y < rows - 2; y++) {
            const t1s = textGrid[y][x];
            const t2s = textGrid[y + 1][x];
            const t3s = textGrid[y + 2][x];
            if (t1s.length > 0 && t2s.length > 0 && t3s.length > 0) {
                t1s.forEach(t1 => {
                    t2s.forEach(t2 => {
                        t3s.forEach(t3 => {
                            checkAndAddRule(t1, t2, t3);
                        });
                    });
                });
            }
        }
    }

    // Regeln zuweisen
    activeRules.forEach(rule => {
        if (validNouns.includes(rule.object)) {
            if (rule.subject !== rule.object) {
                transformations[rule.subject] = rule.object;
            }
        } else {
            properties[rule.subject].add(rule.object);
        }
    });

    // Transformationen anwenden
    let transformedAny = false;
    entities.forEach(ent => {
        if (transformations[ent.type]) {
            const newType = transformations[ent.type];
            ent.type = newType;
            if (ent.el) {
                ent.el.className = `entity ${newType}`;
                ent.el.innerHTML = getEntityHTML(newType);
            }
            transformedAny = true;
        }
    });
}

function hasProperty(entity, prop) {
    if (entity.type.startsWith('text_')) {
        return prop === 'push'; // Textblöcke sind standardmäßig schiebbar
    }
    return properties[entity.type] && properties[entity.type].has(prop);
}

// 3D-Schatten und Autotiling aktualisieren
function updateVisuals() {
    const edgeSize = Math.max(2, Math.floor(tileSize * 0.08));
    const radiusValue = Math.max(4, Math.floor(tileSize * 0.15));
    const radius = radiusValue + 'px';

    board.style.setProperty('--tile-size', `${tileSize}px`);

    entities.forEach(ent => {
        const el = ent.el;
        if (!el) return;

        const isMoving = movingEntities.includes(ent);
        let t = false, r = false, b = false, l = false;

        // Autotiling für Wände
        if (!isMoving && ent.type === 'wall') {
            t = entities.some(e => e.type === 'wall' && e.x === ent.x && e.y === ent.y - 1);
            r = entities.some(e => e.type === 'wall' && e.x === ent.x + 1 && e.y === ent.y);
            b = entities.some(e => e.type === 'wall' && e.x === ent.x && e.y === ent.y + 1);
            l = entities.some(e => e.type === 'wall' && e.x === ent.x - 1 && e.y === ent.y);
        }

        // Dynamischer Eckenradius für Wände
        if (ent.type === 'wall') {
            el.style.borderTopLeftRadius = (t || l) ? '0' : radius;
            el.style.borderTopRightRadius = (t || r) ? '0' : radius;
            el.style.borderBottomRightRadius = (b || r) ? '0' : radius;
            el.style.borderBottomLeftRadius = (b || l) ? '0' : radius;
        }

        // 3D-Schattenwurf (rechts/unten hell, links/oben dunkel)
        const shadows = [];
        if (!t) shadows.push(`inset 0 ${edgeSize}px 0 rgba(0,0,0,0.3)`);
        if (!l) shadows.push(`inset ${edgeSize}px 0 0 rgba(0,0,0,0.3)`);
        if (!b) shadows.push(`inset 0 -${edgeSize}px 0 rgba(255,255,255,0.4)`);
        if (!r) shadows.push(`inset -${edgeSize}px 0 0 rgba(255,255,255,0.4)`);

        el.style.boxShadow = shadows.join(', ') || 'none';
    });
}

function updatePositions() {
    entities.forEach(item => {
        if (!item.el) return;
        item.el.style.width = `${tileSize}px`;
        item.el.style.height = `${tileSize}px`;
        item.el.style.transform = `translate(${item.x * tileSize}px, ${item.y * tileSize}px)`;
    });
}

function resize(forceCenter = false) {
    const maxW = container.clientWidth * 0.95;
    const maxH = container.clientHeight * 0.95;
    tileSize = Math.floor(Math.min(maxW / cols, maxH / rows));

    if (tileSize < 30) tileSize = 30;

    board.style.width = `${tileSize * cols}px`;
    board.style.height = `${tileSize * rows}px`;

    updateVisuals();
    updatePositions();

    if (forceCenter) {
        resetCamera();
    } else {
        applyTransform();
    }
}

// Kamera-Transformationen anwenden
function applyTransform() {
    board.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
}

function resetCamera() {
    const containerW = container.clientWidth;
    const containerH = container.clientHeight;
    const boardW = tileSize * cols;
    const boardH = tileSize * rows;

    scale = Math.min(containerW / boardW, containerH / boardH) * 0.85;
    if (scale > 1.5) scale = 1.5;
    if (scale < 0.3) scale = 0.3;

    panX = (containerW - boardW * scale) / 2;
    panY = (containerH - boardH * scale) / 2;
    applyTransform();
}

// Augen-Steuerung
function updateEyes(entity, xDir, yDir) {
    const eyes = entity.el.querySelector('.eyes');
    if (eyes) eyes.style.transform = `translate(${xDir * 35}%, ${yDir * 35}%)`;
}

// Undo-Verlauf speichern
function saveUndoState() {
    const state = entities.map(ent => ({
        type: ent.type,
        x: ent.x,
        y: ent.y
    }));
    undoHistory.push(state);
    if (undoHistory.length > 100) {
        undoHistory.shift();
    }
}

// Letzten Schritt rückgängig machen
function undo() {
    if (isAnimating || undoHistory.length === 0) return;

    entities.forEach(ent => {
        if (ent.el) ent.el.remove();
    });

    const previousState = undoHistory.pop();
    entities = [];

    previousState.forEach(item => {
        const el = createEntity(item.type, item.x, item.y);
        entities.push({
            id: entityIdCounter++,
            type: item.type,
            x: item.x,
            y: item.y,
            el
        });
    });

    document.getElementById('stuck-warning').style.display = 'none';

    parseRules();
    updateVisuals();
    updatePositions();
}

// Bewegung ausführen
function move(dx, dy) {
    if (isAnimating || overlay.classList.contains('visible')) return;

    const youEntities = entities.filter(ent => hasProperty(ent, 'you'));
    if (youEntities.length === 0) return;

    saveUndoState();

    const moves = new Map();
    const finalMovedEntities = new Set();

    // Rekursive Kollisionsprüfung (Schieben)
    function tryPushEntity(ent, dx, dy, visited = new Set()) {
        if (visited.has(ent)) return true;
        visited.add(ent);

        const nx = ent.x + dx;
        const ny = ent.y + dy;

        // Spielfeld-Grenzen prüfen
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
            return false;
        }

        const targets = entities.filter(e => e.x === nx && e.y === ny);

        const hasStop = targets.some(t => hasProperty(t, 'stop') && !hasProperty(t, 'push'));
        if (hasStop) {
            return false;
        }

        const pushables = targets.filter(t => hasProperty(t, 'push'));
        for (const p of pushables) {
            if (!tryPushEntity(p, dx, dy, visited)) {
                return false;
            }
        }

        moves.set(ent, { x: nx, y: ny });
        return true;
    }

    youEntities.forEach(you => {
        const visited = new Set();
        if (tryPushEntity(you, dx, dy, visited)) {
            visited.forEach(e => finalMovedEntities.add(e));
        }
    });

    if (finalMovedEntities.size > 0) {
        isAnimating = true;
        movingEntities = Array.from(finalMovedEntities);

        movingEntities.forEach(ent => {
            const target = moves.get(ent);
            if (target) {
                ent.x = target.x;
                ent.y = target.y;

                if (ent.type === 'baba' || ent.type === 'keke') {
                    updateEyes(ent, dx, dy);
                }
            }
        });

        updateVisuals();
        updatePositions();

        setTimeout(() => {
            isAnimating = false;
            movingEntities = [];
            updateVisuals();
            resolvePostMoveState();
        }, 150);
    } else {
        youEntities.forEach(you => {
            bumpAnimation(you.el, dx, dy);
        });
        undoHistory.pop(); // Wenn sich nichts bewegt hat, löschen wir den Undo-Schritt
    }
}

function bumpAnimation(el, dx, dy) {
    if (!el) return;
    let bumpClass = '';
    if (dx === 1) bumpClass = 'bump-right';
    else if (dx === -1) bumpClass = 'bump-left';
    else if (dy === 1) bumpClass = 'bump-down';
    else if (dy === -1) bumpClass = 'bump-up';

    if (bumpClass) {
        el.classList.add(bumpClass);
        setTimeout(() => el.classList.remove(bumpClass), 150);
    }
}

// Nach der Bewegung Kollisionen und Zustände auflösen
function resolvePostMoveState() {
    parseRules();

    // Entitäten nach Zellen gruppieren
    const cellEntities = {};
    entities.forEach(ent => {
        const key = `${ent.x},${ent.y}`;
        if (!cellEntities[key]) cellEntities[key] = [];
        cellEntities[key].push(ent);
    });

    let toDestroy = new Set();
    let won = false;

    for (const key in cellEntities) {
        const ents = cellEntities[key];

        // 1. SINK
        const sinkEnt = ents.find(e => hasProperty(e, 'sink'));
        if (sinkEnt) {
            ents.forEach(e => toDestroy.add(e));
        }

        // 2. OPEN & SHUT
        const openEnt = ents.find(e => hasProperty(e, 'open'));
        const shutEnt = ents.find(e => hasProperty(e, 'shut'));
        if (openEnt && shutEnt) {
            ents.forEach(e => {
                if (hasProperty(e, 'open') || hasProperty(e, 'shut')) {
                    toDestroy.add(e);
                }
            });
        }

        // 3. MELT & HOT
        const hotEnt = ents.find(e => hasProperty(e, 'hot'));
        if (hotEnt) {
            ents.forEach(e => {
                if (hasProperty(e, 'melt')) {
                    toDestroy.add(e);
                }
            });
        }

        // 4. DEFEAT / KILL
        const defeatEnt = ents.find(e => hasProperty(e, 'defeat') || hasProperty(e, 'kill'));
        if (defeatEnt) {
            ents.forEach(e => {
                if (hasProperty(e, 'you')) {
                    toDestroy.add(e);
                }
            });
        }

        // 5. WIN
        const winEnt = ents.find(e => hasProperty(e, 'win'));
        if (winEnt) {
            const hasYou = ents.some(e => hasProperty(e, 'you') && !toDestroy.has(e));
            if (hasYou) {
                won = true;
            }
        }
    }

    if (toDestroy.size > 0) {
        toDestroy.forEach(ent => {
            if (ent.el) ent.el.remove();
            entities = entities.filter(e => e !== ent);
        });
        parseRules(); // Erneute Regelauswertung falls Wörter zerstört wurden
    }

    updateVisuals();
    updatePositions();

    if (won) {
        overlay.classList.add('visible');
        return;
    }

    const youRemaining = entities.some(ent => hasProperty(ent, 'you'));
    const stuckWarning = document.getElementById('stuck-warning');
    if (!youRemaining) {
        stuckWarning.style.display = 'block';
    } else {
        stuckWarning.style.display = 'none';
    }
}

// Idle-Look-Around der Augen
function setupIdleLookAround() {
    setInterval(() => {
        if (isAnimating || overlay.classList.contains('visible')) return;
        entities.forEach(ent => {
            if ((ent.type === 'baba' || ent.type === 'keke') && ent.el && Math.random() < 0.25) {
                const rx = (Math.random() - 0.5) * 30;
                const ry = (Math.random() - 0.5) * 30;
                const eyes = ent.el.querySelector('.eyes');
                if (eyes) eyes.style.transform = `translate(${rx}%, ${ry}%)`;
            }
        });
    }, 1500);
}

// Input & Event-Setup
function setupEventHandlers() {
    window.addEventListener('resize', () => resize(false));

    // Tastatur Steuerung
    document.addEventListener('keydown', (e) => {
        if (e.key === 'u' || e.key === 'U' || e.key === 'Backspace') {
            undo();
            e.preventDefault();
            return;
        }
        switch(e.key) {
            case 'ArrowUp': case 'w': case 'W': move(0, -1); e.preventDefault(); break;
            case 'ArrowDown': case 's': case 'S': move(0, 1); e.preventDefault(); break;
            case 'ArrowLeft': case 'a': case 'A': move(-1, 0); e.preventDefault(); break;
            case 'ArrowRight': case 'd': case 'D': move(1, 0); e.preventDefault(); break;
        }
    });

    // Zoom per Mausrad
    container.addEventListener('wheel', (e) => {
        e.preventDefault();
        const zoomSpeed = 0.05;
        if (e.deltaY < 0) {
            scale = Math.min(3.0, scale + zoomSpeed);
        } else {
            scale = Math.max(0.2, scale - zoomSpeed);
        }
        applyTransform();
    }, { passive: false });

    // Drag-to-Pan (Maus) & Editor-Zeichnen
    container.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || e.target.tagName === 'BUTTON') return;
        
        const rect = board.getBoundingClientRect();
        const insideGrid = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
        
        if (isEditorOpen && isEditMode && insideGrid) {
            isDraggingToDraw = true;
            handleGridClick(e);
        } else {
            isDragging = true;
            dragStartX = e.clientX - panX;
            dragStartY = e.clientY - panY;
        }
    });

    window.addEventListener('mousemove', (e) => {
        if (isDraggingToDraw && isEditorOpen && isEditMode) {
            handleGridClick(e);
            return;
        }
        if (!isDragging) return;
        panX = e.clientX - dragStartX;
        panY = e.clientY - dragStartY;
        applyTransform();
    });

    window.addEventListener('mouseup', () => {
        isDragging = false;
        isDraggingToDraw = false;
    });

    // Touch-Steuerung für Mobilgeräte (Swipe, Tap & Zwei-Finger-Zoom/Pan)
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;
    let touchStartTime = 0;

    let touchStartDist = 0;
    let initialScale = 1.0;
    let isTwoFingerDragging = false;

    const getTouchDist = (e) => {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
    };

    container.addEventListener('touchstart', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        
        if (e.touches.length === 1) {
            isTwoFingerDragging = false;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchEndX = touchStartX;
            touchEndY = touchStartY;
            touchStartTime = Date.now();
        } else if (e.touches.length === 2) {
            isTwoFingerDragging = true;
            touchStartDist = getTouchDist(e);
            initialScale = scale;
            
            const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            dragStartX = midX - panX;
            dragStartY = midY - panY;
        }
    }, { passive: true });

    container.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && !isTwoFingerDragging) {
            touchEndX = e.touches[0].clientX;
            touchEndY = e.touches[0].clientY;
        } else if (e.touches.length === 2 && isTwoFingerDragging) {
            const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            panX = midX - dragStartX;
            panY = midY - dragStartY;

            const dist = getTouchDist(e);
            const factor = dist / touchStartDist;
            scale = Math.max(0.2, Math.min(3.0, initialScale * factor));
            applyTransform();
        }
    }, { passive: true });

    container.addEventListener('touchend', (e) => {
        if (isTwoFingerDragging) {
            if (e.touches.length < 2) {
                isTwoFingerDragging = false;
            }
            return;
        }

        const elapsedTime = Date.now() - touchStartTime;
        const dx = touchEndX - touchStartX;
        const dy = touchEndY - touchStartY;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);

        // 1. Swipe Erkennung
        if (elapsedTime < 300 && Math.max(absX, absY) > 30) {
            if (absX > absY) {
                if (dx > 0) move(1, 0);
                else move(-1, 0);
            } else {
                if (dy > 0) move(0, 1);
                else move(0, -1);
            }
        }
        // 2. Tap Erkennung (Inklusive Editor-Tap Zeichnen)
        else if (elapsedTime < 250 && Math.max(absX, absY) < 10) {
            if (isEditorOpen && isEditMode) {
                // Auf Touchscreens wird durch kurzes Tippen gezeichnet/gelöscht
                const rect = board.getBoundingClientRect();
                const cellWidth = rect.width / cols;
                const cellHeight = rect.height / rows;
                const x = Math.floor((touchEndX - rect.left) / cellWidth);
                const y = Math.floor((touchEndY - rect.top) / cellHeight);
                if (x >= 0 && x < cols && y >= 0 && y < rows) {
                    modifyGridCell(x, y);
                }
            } else {
                const you = entities.find(ent => hasProperty(ent, 'you'));
                if (you && you.el) {
                    const rect = you.el.getBoundingClientRect();
                    const playerCenterX = rect.left + rect.width / 2;
                    const playerCenterY = rect.top + rect.height / 2;

                    const tapDx = touchEndX - playerCenterX;
                    const tapDy = touchEndY - playerCenterY;

                    if (Math.abs(tapDx) > Math.abs(tapDy)) {
                        if (tapDx > 0) move(1, 0);
                        else move(-1, 0);
                    } else {
                        if (tapDy > 0) move(0, 1);
                        else move(0, -1);
                    }
                }
            }
        }
    });
}

// ==========================================
// LEVEL EDITOR LOGIK & ZUSTAND
// ==========================================
let isEditorOpen = false;
let isEditMode = true; // True zum Bauen, False zum Testen
let editorSelectedType = 'baba'; // Aktuelle Auswahl in der Palette
let savedEditState = null; // Snapshot vor dem Testen
let isDraggingToDraw = false; // Drag-to-Draw Zustand

let customLevelJSON = {
    name: "Eigener Entwurf",
    cols: 11,
    rows: 8,
    entities: [
        { type: "baba", x: 2, y: 3 },
        { type: "text_baba", x: 2, y: 1 },
        { type: "text_is", x: 3, y: 1 },
        { type: "text_you", x: 4, y: 1 },
        { type: "flag", x: 8, y: 3 },
        { type: "text_flag", x: 7, y: 6 },
        { type: "text_is", x: 8, y: 6 },
        { type: "text_win", x: 9, y: 6 }
    ]
};

// Kopiert das aktuelle Level in den Editor
function copyCurrentLevelToCustom() {
    if (currentLevelIndex === 'custom') return;
    
    customLevelJSON.name = `Kopie von ${levels[currentLevelIndex].name}`;
    customLevelJSON.cols = cols;
    customLevelJSON.rows = rows;
    customLevelJSON.entities = entities.map(ent => ({
        type: ent.type,
        x: ent.x,
        y: ent.y
    }));
    updateJSONTextArea();
}

// Editor öffnen / schließen
function toggleEditor() {
    isEditorOpen = !isEditorOpen;
    const panel = document.getElementById('editor-panel');
    const layout = document.getElementById('main-layout');
    const btn = document.getElementById('editor-toggle-btn');
    
    if (isEditorOpen) {
        panel.classList.add('visible');
        layout.classList.add('editor-active');
        btn.textContent = 'Editor schließen';
        btn.style.backgroundColor = '#ff4d4d';
        btn.style.color = 'white';
        btn.style.boxShadow = '0 3px 0 #cc2929';
        
        if (currentLevelIndex !== 'custom') {
            copyCurrentLevelToCustom();
            changeLevel('custom');
        }
    } else {
        panel.classList.remove('visible');
        layout.classList.remove('editor-active');
        btn.textContent = 'Editor';
        btn.style.backgroundColor = '#ffd166';
        btn.style.color = '#121822';
        btn.style.boxShadow = '0 3px 0 #b29247';
        
        setEditorMode(false);
    }
    resize(false);
}

// Bearbeiten- vs Test-Modus
function setEditorMode(edit) {
    isEditMode = edit;
    const modeBtn = document.getElementById('editor-mode-btn');
    const testBtn = document.getElementById('editor-test-btn');
    
    if (isEditMode) {
        modeBtn.classList.add('active');
        testBtn.classList.remove('active');
        
        // Zustand von vor dem Testen wiederherstellen
        if (savedEditState) {
            entities.forEach(ent => {
                if (ent.el) ent.el.remove();
            });
            entities = [];
            savedEditState.forEach(item => {
                const el = createEntity(item.type, item.x, item.y);
                entities.push({
                    id: entityIdCounter++,
                    type: item.type,
                    x: item.x,
                    y: item.y,
                    el
                });
            });
            savedEditState = null;
            
            overlay.classList.remove('visible');
            document.getElementById('stuck-warning').style.display = 'none';
            
            parseRules();
            updateVisuals();
            updatePositions();
        }
    } else {
        modeBtn.classList.remove('active');
        testBtn.classList.add('active');
        
        // Snapshot sichern
        savedEditState = entities.map(ent => ({
            type: ent.type,
            x: ent.x,
            y: ent.y
        }));
        
        isAnimating = false;
    }
}

// Palette-Auswahl
function selectPalette(type) {
    editorSelectedType = type;
    
    const btns = document.querySelectorAll('.palette-btn');
    btns.forEach(btn => btn.classList.remove('active'));
    
    const clickedBtn = document.getElementById(`pal-${type}`);
    if (clickedBtn) {
        clickedBtn.classList.add('active');
    }
}

// Klick auf Gitter auswerten
function handleGridClick(e) {
    const rect = board.getBoundingClientRect();
    const cellWidth = rect.width / cols;
    const cellHeight = rect.height / rows;
    
    const x = Math.floor((e.clientX - rect.left) / cellWidth);
    const y = Math.floor((e.clientY - rect.top) / cellHeight);
    
    if (x >= 0 && x < cols && y >= 0 && y < rows) {
        modifyGridCell(x, y);
    }
}

// Zelle manipulieren
function modifyGridCell(x, y) {
    if (editorSelectedType === 'eraser') {
        // Alle Elemente an dieser Position löschen
        const toRemove = entities.filter(ent => ent.x === x && ent.y === y);
        toRemove.forEach(ent => {
            if (ent.el) ent.el.remove();
            entities = entities.filter(e => e !== ent);
        });
    } else {
        // Elementtyp an Position platzieren
        const alreadyExists = entities.some(ent => ent.x === x && ent.y === y && ent.type === editorSelectedType);
        if (alreadyExists) return; // Duplikate verhindern
        
        const el = createEntity(editorSelectedType, x, y);
        entities.push({
            id: entityIdCounter++,
            type: editorSelectedType,
            x,
            y,
            el
        });
    }
    
    parseRules();
    updateVisuals();
    updatePositions();
    
    if (currentLevelIndex === 'custom') {
        customLevelJSON.entities = entities.map(ent => ({
            type: ent.type,
            x: ent.x,
            y: ent.y
        }));
        updateJSONTextArea();
    }
}

// Gittergröße anpassen
function resizeEditorGrid() {
    if (currentLevelIndex !== 'custom') return;
    
    const newCols = parseInt(document.getElementById('editor-cols').value) || 11;
    const newRows = parseInt(document.getElementById('editor-rows').value) || 8;
    
    const clampedCols = Math.max(5, Math.min(30, newCols));
    const clampedRows = Math.max(5, Math.min(30, newRows));
    
    document.getElementById('editor-cols').value = clampedCols;
    document.getElementById('editor-rows').value = clampedRows;
    
    customLevelJSON.cols = clampedCols;
    customLevelJSON.rows = clampedRows;
    cols = clampedCols;
    rows = clampedRows;
    
    // Elemente außerhalb des Gitters löschen
    entities.forEach(ent => {
        if (ent.x >= cols || ent.y >= rows) {
            if (ent.el) ent.el.remove();
        }
    });
    entities = entities.filter(ent => ent.x < cols && ent.y < rows);
    
    customLevelJSON.entities = entities.map(ent => ({
        type: ent.type,
        x: ent.x,
        y: ent.y
    }));
    
    updateJSONTextArea();
    resize(false);
}

// Level-Details updaten
function updateLevelMetadata() {
    if (currentLevelIndex !== 'custom') return;
    const name = document.getElementById('editor-level-name').value || 'Custom Level';
    customLevelJSON.name = name;
    levelNameEl.textContent = name;
    updateJSONTextArea();
}

// JSON-Textarea aktualisieren
function updateJSONTextArea() {
    const jsonStr = JSON.stringify(customLevelJSON, null, 2);
    document.getElementById('editor-json-area').value = jsonStr;
}

// Import aus der Textarea
function importFromTextArea() {
    const txt = document.getElementById('editor-json-area').value;
    try {
        const data = JSON.parse(txt);
        if (loadLevelFromJSON(data)) {
            alert("Level erfolgreich aus JSON geladen!");
        }
    } catch(e) {
        alert("Fehler beim Parsen des JSON-Codes: " + e.message);
    }
}

// In Zwischenablage kopieren
function exportToClipboard() {
    const jsonStr = JSON.stringify(customLevelJSON, null, 2);
    navigator.clipboard.writeText(jsonStr)
        .then(() => alert("Level-JSON in die Zwischenablage kopiert!"))
        .catch(err => alert("Kopieren fehlgeschlagen: " + err));
}

// Aus Zwischenablage laden
function importFromClipboard() {
    navigator.clipboard.readText()
        .then(txt => {
            try {
                const data = JSON.parse(txt);
                if (loadLevelFromJSON(data)) {
                    alert("Level erfolgreich aus Zwischenablage geladen!");
                }
            } catch(e) {
                alert("Ungültiges JSON im Clipboard: " + e.message);
            }
        })
        .catch(err => alert("Auslesen des Clipboards fehlgeschlagen: " + err));
}

// Als Datei speichern
function exportToFile() {
    const jsonStr = JSON.stringify(customLevelJSON, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `${customLevelJSON.name.toLowerCase().replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

// Datei-Auswahl auslösen
function triggerFileInput() {
    document.getElementById('editor-file-input').click();
}

// Datei importieren
function importFromFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const data = JSON.parse(event.target.result);
            if (loadLevelFromJSON(data)) {
                alert(`Level '${data.name}' erfolgreich geladen!`);
            }
        } catch(err) {
            alert("Fehler beim Lesen der Datei: " + err.message);
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

// Level laden Hilfsfunktion
function loadLevelFromJSON(data) {
    if (!data || typeof data.name !== 'string' || typeof data.cols !== 'number' || typeof data.rows !== 'number' || !Array.isArray(data.entities)) {
        alert("Ungültiges Level-Format! JSON benötigt: name, cols, rows, entities");
        return false;
    }
    
    customLevelJSON = data;
    
    if (currentLevelIndex === 'custom') {
        initLevel();
    } else {
        changeLevel('custom');
        if (!isEditorOpen) {
            toggleEditor();
        }
    }
    return true;
}

// Initialisierung
buildLevelSelector();
initLevel();
setupIdleLookAround();
setupEventHandlers();
