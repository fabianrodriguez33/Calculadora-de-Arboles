class TreeNode {
  constructor(type, value = null, left = null, right = null) {
    this.type = type;
    this.value = value;
    this.left = left;
    this.right = right;
    this.x = 0;
    this.y = 0;
    this.evaluatedValue = null;
  }

  isLeaf() {
    return this.type === 'number' || this.type === 'variable';
  }

  isUnary() {
    return this.type === 'factorial' || this.type === 'sqrt' || this.type === 'derivative';
  }
}

class ExpressionTreeEditor {
  constructor() {
    this.root = null;
    this.selectedNode = null;
    this.svg = document.getElementById('tree-svg');
    this.xInput = document.getElementById('x-value');
    this.statusMessage = document.getElementById('status-message');
    this.resultOutput = document.getElementById('final-result');
    this.preorderOutput = document.getElementById('preorder-output');
    this.inorderOutput = document.getElementById('inorder-output');
    this.postorderOutput = document.getElementById('postorder-output');
    this.normalExpressionOutput = document.getElementById('normal-expression');
    this.nodeEditor = document.getElementById('node-editor');

    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.isPanning = false;
    this.startPanX = 0;
    this.startPanY = 0;

    this.draggedNode = null;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.hasDragged = false;
    this.nodeElements = new Map();

    this.bindEvents();
    this.initializeThemeToggle();
  }

  bindEvents() {
    document.getElementById('load-example').addEventListener('click', () => this.loadExample());
    document.getElementById('new-root').addEventListener('click', () => this.createNewTree());
    document.getElementById('evaluate-tree').addEventListener('click', () => this.evaluateCurrentTree());

    this.xInput.addEventListener('input', () => {
      if (this.root) this.evaluateCurrentTree();
    });

    document.getElementById('zoom-in').addEventListener('click', () => this.zoomIn());
    document.getElementById('zoom-out').addEventListener('click', () => this.zoomOut());
    document.getElementById('zoom-reset').addEventListener('click', () => this.resetView());

    this.svg.addEventListener('mousedown', (e) => this.startPan(e));
    this.svg.addEventListener('mousemove', (e) => this.pan(e));
    this.svg.addEventListener('mouseup', () => this.endPan());
    this.svg.addEventListener('mouseleave', () => this.endPan());

    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.deltaY < 0) this.zoomIn();
      else this.zoomOut();
    }, { passive: false });

    this.svg.addEventListener('click', (e) => {
      if (e.target === this.svg || e.target.closest('#main-group') === null) {
        this.deselectNode();
      }
    });
  }

  initializeThemeToggle() {
    const button = document.querySelector('[data-theme-toggle]');
    const root = document.documentElement;
    let currentTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    root.setAttribute('data-theme', root.getAttribute('data-theme') || currentTheme);

    button.addEventListener('click', () => {
      currentTheme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', currentTheme);
      if (this.root) this.renderTree();
    });
  }

  // ============ CONSTRUCCIÓN ============
  createNewTree() {
    this.root = new TreeNode('operator', '+');
    this.root.left = new TreeNode('variable', 'x');
    this.root.right = new TreeNode('number', 1);
    this.selectedNode = this.root;
    this.resetView();
    this.renderTree();
    this.evaluateCurrentTree();
    this.renderNodeEditor();
    this.showStatus('Árbol nuevo creado.');
  }

  loadExample() {
    const factorialNode = new TreeNode('factorial', '!', new TreeNode('number', 4));
    const divisionNode = new TreeNode('operator', '/', factorialNode, new TreeNode('number', 2));
    const powerNode = new TreeNode('operator', '^', new TreeNode('variable', 'x'), new TreeNode('number', 2));
    const multiplicationNode = new TreeNode('operator', '*', divisionNode, powerNode);
    const sqrtNode = new TreeNode('sqrt', '√', new TreeNode('number', 16));
    const linearTerm = new TreeNode('operator', '*', sqrtNode, new TreeNode('variable', 'x'));
    const leftSum = new TreeNode('operator', '+', multiplicationNode, linearTerm);
    const powerConstant = new TreeNode('operator', '^', new TreeNode('number', 5), new TreeNode('number', 3));
    const fullExpression = new TreeNode('operator', '-', leftSum, powerConstant);
    this.root = new TreeNode('derivative', 'd/dx', fullExpression);
    this.selectedNode = null;
    this.resetView();
    this.renderTree();
    this.evaluateCurrentTree();
    this.renderNodeEditor();
    this.showStatus('Ejemplo cargado.');
  }

  selectNode(node) {
    this.selectedNode = node;
    this.renderTree();
    this.renderNodeEditor();
  }

  deselectNode() {
    this.selectedNode = null;
    this.renderTree();
    this.renderNodeEditor();
  }

  // ============ EDITOR DE NODO ============
  renderNodeEditor() {
    if (!this.selectedNode) {
      this.nodeEditor.innerHTML = '<p class="empty-state">Haz clic en un nodo para editarlo</p>';
      return;
    }

    const node = this.selectedNode;
    const isLeaf = node.isLeaf();
    const isUnary = node.isUnary();
    const badgeColor = this.getNodeColorValue(node);

    let typeOptions = '';
    const types = [
      { v: 'number', l: 'Número' },
      { v: 'variable', l: 'Variable (x)' },
      { v: '+', l: 'Suma (+)' },
      { v: '-', l: 'Resta (−)' },
      { v: '*', l: 'Multiplicación (×)' },
      { v: '/', l: 'División (÷)' },
      { v: '^', l: 'Potencia (^)' },
      { v: '!', l: 'Factorial (!)' },
      { v: '√', l: 'Raíz (√)' },
      { v: 'd/dx', l: 'Derivada (d/dx)' },
    ];
    types.forEach(t => {
      const selected = this.matchesType(node, t.v) ? 'selected' : '';
      typeOptions += `<option value="${t.v}" ${selected}>${t.l}</option>`;
    });

    const valueInput = node.type === 'number'
      ? `<input id="edit-value" type="number" step="any" value="${node.value}" placeholder="Valor" />`
      : '';

    const canHaveLeft = !isLeaf && !node.left;
    const canHaveRight = !isLeaf && !isUnary && !node.right;

    let childButtons = '';
    if (!isLeaf) {
      childButtons = `
        <div class="editor-actions">
          <button id="add-left" class="btn btn-secondary" ${canHaveLeft ? '' : 'disabled'}>
            + Hijo izq
          </button>
          <button id="add-right" class="btn btn-secondary" ${canHaveRight ? '' : 'disabled'}>
            + Hijo der
          </button>
        </div>
      `;
    } else {
      childButtons = `
        <div class="editor-actions">
          <button class="btn btn-secondary" disabled title="Las hojas no tienen hijos">
            + Hijo izq
          </button>
          <button class="btn btn-secondary" disabled title="Las hojas no tienen hijos">
            + Hijo der
          </button>
        </div>
      `;
    }

    this.nodeEditor.innerHTML = `
      <div class="node-info">
        <div class="node-badge" style="background: ${badgeColor}">
          ${this.nodeLabel(node)}
        </div>
        <div class="node-info-text">
          <div class="node-info-label">Tipo: ${node.type}</div>
          <div class="node-info-value">${this.nodeDescription(node)}</div>
        </div>
      </div>

      <div class="editor-row">
        <select id="edit-type">${typeOptions}</select>
        ${valueInput}
      </div>

      <div class="editor-actions-full">
        <button id="apply-edit" class="btn btn-primary">Aplicar</button>
        <button id="delete-node" class="btn btn-danger">Eliminar</button>
      </div>

      ${childButtons}
    `;

    // Bind events
    document.getElementById('edit-type').addEventListener('change', (e) => {
      // Update value input visibility
      const type = e.target.value;
      const row = e.target.parentElement;
      const existingValueInput = row.querySelector('#edit-value');
      if (type === 'number' && !existingValueInput) {
        const input = document.createElement('input');
        input.id = 'edit-value';
        input.type = 'number';
        input.step = 'any';
        input.placeholder = 'Valor';
        row.appendChild(input);
      } else if (type !== 'number' && existingValueInput) {
        existingValueInput.remove();
      }
    });

    document.getElementById('apply-edit').addEventListener('click', () => this.applyEdit());
    document.getElementById('delete-node').addEventListener('click', () => this.deleteSelectedNode());

    const addLeftBtn = document.getElementById('add-left');
    const addRightBtn = document.getElementById('add-right');
    if (addLeftBtn && !addLeftBtn.disabled) {
      addLeftBtn.addEventListener('click', () => this.addChild('left'));
    }
    if (addRightBtn && !addRightBtn.disabled) {
      addRightBtn.addEventListener('click', () => this.addChild('right'));
    }
  }

  matchesType(node, typeValue) {
    if (typeValue === 'number') return node.type === 'number';
    if (typeValue === 'variable') return node.type === 'variable';
    if (typeValue === '!') return node.type === 'factorial';
    if (typeValue === '√') return node.type === 'sqrt';
    if (typeValue === 'd/dx') return node.type === 'derivative';
    return node.type === 'operator' && node.value === typeValue;
  }

  nodeDescription(node) {
    if (node.type === 'number') return `Número: ${node.value}`;
    if (node.type === 'variable') return 'Variable x';
    if (node.type === 'factorial') return `Factorial de (${this.nodeLabel(node.left || {})})`;
    if (node.type === 'sqrt') return `Raíz de (${this.nodeLabel(node.left || {})})`;
    if (node.type === 'derivative') return `Derivada de (${this.nodeLabel(node.left || {})})`;
    return `Operador ${node.value}`;
  }

  applyEdit() {
    if (!this.selectedNode) return;

    const newType = document.getElementById('edit-type').value;
    const valueInput = document.getElementById('edit-value');
    const node = this.selectedNode;

    // Determine new node type
    let nodeType, value;
    if (newType === 'number') {
      const num = parseFloat(valueInput?.value);
      if (isNaN(num)) {
        this.showStatus('Ingresa un número válido.', true);
        return;
      }
      nodeType = 'number';
      value = num;
    } else if (newType === 'variable') {
      nodeType = 'variable';
      value = 'x';
    } else if (newType === '!') {
      nodeType = 'factorial';
      value = '!';
    } else if (newType === '√') {
      nodeType = 'sqrt';
      value = '√';
    } else if (newType === 'd/dx') {
      nodeType = 'derivative';
      value = 'd/dx';
    } else {
      nodeType = 'operator';
      value = newType;
    }

    // If changing to leaf, remove children
    if (nodeType === 'number' || nodeType === 'variable') {
      node.left = null;
      node.right = null;
    }
    // If changing to unary, remove right child
    if (nodeType === 'factorial' || nodeType === 'sqrt' || nodeType === 'derivative') {
      node.right = null;
    }

    node.type = nodeType;
    node.value = value;
    node.evaluatedValue = null;

    this.renderTree();
    this.evaluateCurrentTree();
    this.renderNodeEditor();
    this.showStatus('Nodo actualizado.');
  }

  addChild(position) {
    if (!this.selectedNode) return;
    const node = this.selectedNode;

    if (node.isLeaf()) {
      this.showStatus('Las hojas no pueden tener hijos.', true);
      return;
    }

    if (position === 'left' && node.left) {
      this.showStatus('Ya tiene hijo izquierdo.', true);
      return;
    }
    if (position === 'right' && (node.right || node.isUnary())) {
      this.showStatus('No puede tener hijo derecho aquí.', true);
      return;
    }

    // Create a default child (number 0)
    const newNode = new TreeNode('number', 0);

    if (position === 'left') {
      node.left = newNode;
    } else {
      node.right = newNode;
    }

    this.selectedNode = newNode;
    this.renderTree();
    this.evaluateCurrentTree();
    this.renderNodeEditor();
    this.showStatus(`Hijo ${position === 'left' ? 'izquierdo' : 'derecho'} agregado. Edítalo ahora.`);
  }

  deleteSelectedNode() {
    if (!this.selectedNode) return;

    if (this.selectedNode === this.root) {
      this.root = null;
      this.selectedNode = null;
      this.renderTree();
      this.clearResults();
      this.renderNodeEditor();
      this.showStatus('Árbol eliminado.');
      return;
    }

    const parent = this.findParent(this.root, this.selectedNode);
    if (parent) {
      if (parent.left === this.selectedNode) parent.left = null;
      else if (parent.right === this.selectedNode) parent.right = null;
    }

    this.selectedNode = null;
    this.renderTree();
    this.evaluateCurrentTree();
    this.renderNodeEditor();
    this.showStatus('Nodo eliminado.');
  }

  findParent(node, target) {
    if (!node) return null;
    if (node.left === target || node.right === target) return node;
    return this.findParent(node.left, target) || this.findParent(node.right, target);
  }

  // ============ EVALUACIÓN ============
  evaluateCurrentTree() {
    if (!this.root) {
      this.clearResults();
      return;
    }
    const xValue = Number(this.xInput.value);
    if (Number.isNaN(xValue)) {
      this.showStatus('Valor de x inválido.', true);
      return;
    }
    try {
      const result = this.evaluateNode(this.root, xValue);
      this.resultOutput.textContent = this.formatNumber(result);
      this.normalExpressionOutput.textContent = this.getNormalExpression(this.root);
      this.preorderOutput.textContent = this.preorder(this.root).join(' ');
      this.inorderOutput.textContent = this.inorder(this.root);
      this.postorderOutput.textContent = this.postorder(this.root).join(' ');
      this.updateNodeValues();
    } catch (error) {
      this.resultOutput.textContent = 'Error';
      this.normalExpressionOutput.textContent = '—';
      this.showStatus(error.message, true);
    }
  }

  clearResults() {
    this.resultOutput.textContent = '—';
    this.normalExpressionOutput.textContent = '—';
    this.preorderOutput.textContent = '—';
    this.inorderOutput.textContent = '—';
    this.postorderOutput.textContent = '—';
  }

  getNormalExpression(node) {
    if (!node) return '';
    if (node.type === 'number') return String(node.value);
    if (node.type === 'variable') return String(node.value);
    if (node.type === 'factorial') return `(${this.getNormalExpression(node.left)}!)`;
    if (node.type === 'sqrt') return `√(${this.getNormalExpression(node.left)})`;
    if (node.type === 'derivative') return `d/dx[${this.getNormalExpression(node.left)}]`;
    const left = this.getNormalExpression(node.left);
    const right = this.getNormalExpression(node.right);
    if (node.value === '^') return `(${left}^${right})`;
    return `(${left} ${node.value} ${right})`;
  }

  preorder(node) {
    if (!node) return [];
    return [this.nodeLabel(node), ...this.preorder(node.left), ...this.preorder(node.right)];
  }

  inorder(node) {
    if (!node) return '';
    if (node.type === 'number' || node.type === 'variable') return String(node.value);
    if (node.type === 'factorial') return `(${this.inorder(node.left)}!)`;
    if (node.type === 'sqrt') return `(√${this.inorder(node.left)})`;
    if (node.type === 'derivative') return `(d/dx ${this.inorder(node.left)})`;
    return `(${this.inorder(node.left)} ${node.value} ${this.inorder(node.right)})`;
  }

  postorder(node) {
    if (!node) return [];
    return [...this.postorder(node.left), ...this.postorder(node.right), this.nodeLabel(node)];
  }

  evaluateNode(node, xValue) {
    if (!node) return 0;
    let result = 0;
    switch (node.type) {
      case 'number': result = Number(node.value); break;
      case 'variable': result = xValue; break;
      case 'operator':
        result = this.applyBinaryOperator(node.value,
          this.evaluateNode(node.left, xValue),
          this.evaluateNode(node.right, xValue));
        break;
      case 'factorial':
        result = this.factorial(this.evaluateNode(node.left, xValue));
        break;
      case 'sqrt': {
        const op = this.evaluateNode(node.left, xValue);
        if (op < 0) throw new Error('Raíz de número negativo.');
        result = Math.sqrt(op);
        break;
      }
      case 'derivative':
        result = this.numericDerivative(node.left, xValue);
        break;
    }
    node.evaluatedValue = result;
    return result;
  }

  applyBinaryOperator(op, l, r) {
    switch (op) {
      case '+': return l + r;
      case '-': return l - r;
      case '*': return l * r;
      case '/':
        if (r === 0) throw new Error('División por cero.');
        return l / r;
      case '^': return Math.pow(l, r);
      default: throw new Error(`Operador no soportado: ${op}`);
    }
  }

  factorial(value) {
    if (!Number.isInteger(value)) throw new Error('Factorial requiere entero.');
    if (value < 0) throw new Error('Factorial de negativo no permitido.');
    let r = 1;
    for (let i = 2; i <= value; i++) r *= i;
    return r;
  }

  numericDerivative(expr, x) {
    const h = 0.0001;
    return (this.evaluateNode(expr, x + h) - this.evaluateNode(expr, x - h)) / (2 * h);
  }

  nodeLabel(node) {
    if (!node) return '?';
    if (node.type === 'number' || node.type === 'variable') return String(node.value);
    return String(node.value).trim();
  }

  // ============ RENDERIZADO ============
  renderTree() {
    if (!this.root) {
      this.svg.innerHTML = '<text x="600" y="360" text-anchor="middle" fill="var(--color-text-faint)" font-size="16" font-family="Satoshi, sans-serif">Árbol vacío. Crea uno nuevo.</text>';
      return;
    }
    this.svg.innerHTML = '';
    this.nodeElements.clear();

    const mainGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    mainGroup.setAttribute('id', 'main-group');
    this.updateTransform(mainGroup);
    this.svg.appendChild(mainGroup);

    const positioned = [];
    const levelGap = 140;
    const nodeSpacing = 100;
    let leafCounter = 0;

    const assignPositions = (node, depth) => {
      if (!node) return;
      if (node.isLeaf()) {
        node.x = leafCounter * nodeSpacing;
        leafCounter++;
      } else {
        if (node.left && node.right) {
          assignPositions(node.left, depth + 1);
          assignPositions(node.right, depth + 1);
          node.x = (node.left.x + node.right.x) / 2;
        } else if (node.left) {
          assignPositions(node.left, depth + 1);
          node.x = node.left.x;
        } else if (node.right) {
          assignPositions(node.right, depth + 1);
          node.x = node.right.x;
        } else {
          node.x = leafCounter * nodeSpacing;
          leafCounter++;
        }
      }
      node.y = 100 + depth * levelGap;
      positioned.push(node);
    };

    assignPositions(this.root, 0);

    const minX = Math.min(...positioned.map(n => n.x));
    const maxX = Math.max(...positioned.map(n => n.x));
    const offsetX = 600 - (maxX - minX) / 2 - minX;
    positioned.forEach(n => { n.x += offsetX; });

    positioned.forEach(node => {
      if (node.left) this.drawEdge(mainGroup, node.x, node.y, node.left.x, node.left.y);
      if (node.right) this.drawEdge(mainGroup, node.x, node.y, node.right.x, node.right.y);
    });

    positioned.forEach(node => this.drawNode(mainGroup, node));
  }

  drawEdge(parent, x1, y1, x2, y2) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1 + 36);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2 - 36);
    line.setAttribute('class', 'edge-line');
    parent.appendChild(line);
  }

  drawNode(parent, node) {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('class', 'node-group');
    if (node === this.selectedNode) group.classList.add('selected');

    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', node.x);
    circle.setAttribute('cy', node.y);
    circle.setAttribute('r', 36);
    circle.setAttribute('class', 'node-circle');
    circle.setAttribute('fill', this.nodeColor(node));

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', node.x);
    text.setAttribute('y', node.evaluatedValue !== null && !node.isLeaf() ? node.y - 5 : node.y);
    text.setAttribute('class', 'node-text');
    text.textContent = this.nodeLabel(node);

    group.appendChild(circle);
    group.appendChild(text);

    if (node.evaluatedValue !== null && !node.isLeaf()) {
      const valueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      valueText.setAttribute('x', node.x);
      valueText.setAttribute('y', node.y + 13);
      valueText.setAttribute('class', 'node-value-text');
      valueText.textContent = `= ${this.formatNumber(node.evaluatedValue)}`;
      group.appendChild(valueText);
    }

    group.addEventListener('mousedown', (e) => this.startDragNode(e, node, group));
    parent.appendChild(group);
    this.nodeElements.set(node, { group, circle, text });
  }

  updateNodeValues() {
    this.nodeElements.forEach(({ group, text }, node) => {
      if (node.evaluatedValue !== null && !node.isLeaf()) {
        let valueText = group.querySelector('.node-value-text');
        if (!valueText) {
          valueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          valueText.setAttribute('class', 'node-value-text');
          group.appendChild(valueText);
          text.setAttribute('y', node.y - 5);
        }
        valueText.setAttribute('x', node.x);
        valueText.setAttribute('y', node.y + 13);
        valueText.textContent = `= ${this.formatNumber(node.evaluatedValue)}`;
      }
    });
  }

  nodeColor(node) {
    const styles = getComputedStyle(document.documentElement);
    if (node.type === 'number' || node.type === 'variable') return styles.getPropertyValue('--color-node-leaf').trim();
    if (node.type === 'derivative') return styles.getPropertyValue('--color-node-derivative').trim();
    return styles.getPropertyValue('--color-node-op').trim();
  }

  getNodeColorValue(node) {
    const styles = getComputedStyle(document.documentElement);
    if (node.type === 'number' || node.type === 'variable') return styles.getPropertyValue('--color-node-leaf').trim();
    if (node.type === 'derivative') return styles.getPropertyValue('--color-node-derivative').trim();
    return styles.getPropertyValue('--color-node-op').trim();
  }

  // ============ DRAG NODOS ============
  startDragNode(e, node, group) {
    e.stopPropagation();
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.hasDragged = false;
    this.draggedNode = node;

    const pt = this.svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const cursorPt = pt.matrixTransform(this.svg.getScreenCTM().inverse());

    const mainGroup = document.getElementById('main-group');
    const transform = mainGroup.getCTM();
    const svgPt = this.svg.createSVGPoint();
    svgPt.x = (cursorPt.x - transform.e) / transform.a;
    svgPt.y = (cursorPt.y - transform.f) / transform.d;

    this.dragOffsetX = svgPt.x - node.x;
    this.dragOffsetY = svgPt.y - node.y;

    const onMove = (ev) => this.dragNode(ev);
    const onUp = () => {
      if (!this.hasDragged) {
        this.selectNode(node);
      }
      this.draggedNode = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  dragNode(e) {
    if (!this.draggedNode) return;
    const dx = e.clientX - this.dragStartX;
    const dy = e.clientY - this.dragStartY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      this.hasDragged = true;
    }

    const pt = this.svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const cursorPt = pt.matrixTransform(this.svg.getScreenCTM().inverse());

    const mainGroup = document.getElementById('main-group');
    const transform = mainGroup.getCTM();
    const svgPt = this.svg.createSVGPoint();
    svgPt.x = (cursorPt.x - transform.e) / transform.a;
    svgPt.y = (cursorPt.y - transform.f) / transform.d;

    this.draggedNode.x = svgPt.x - this.dragOffsetX;
    this.draggedNode.y = svgPt.y - this.dragOffsetY;
    this.renderTree();
  }

  // ============ ZOOM Y PAN ============
  zoomIn() {
    this.zoom = Math.min(this.zoom * 1.2, 4);
    this.updateAllTransforms();
  }
  zoomOut() {
    this.zoom = Math.max(this.zoom / 1.2, 0.2);
    this.updateAllTransforms();
  }
  resetView() {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.updateAllTransforms();
  }
  updateAllTransforms() {
    const mainGroup = document.getElementById('main-group');
    if (mainGroup) this.updateTransform(mainGroup);
  }
  updateTransform(group) {
    group.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.zoom})`);
  }

  startPan(e) {
    if (this.draggedNode) return;
    this.isPanning = true;
    this.startPanX = e.clientX - this.panX;
    this.startPanY = e.clientY - this.panY;
    this.svg.style.cursor = 'grabbing';
  }
  pan(e) {
    if (!this.isPanning || this.draggedNode) return;
    e.preventDefault();
    this.panX = e.clientX - this.startPanX;
    this.panY = e.clientY - this.startPanY;
    this.updateAllTransforms();
  }
  endPan() {
    this.isPanning = false;
    this.svg.style.cursor = 'grab';
  }

  formatNumber(value) {
    if (!Number.isFinite(value)) return 'No definido';
    if (Math.abs(value) < 1e-10) return '0';
    return Number(value.toFixed(4)).toString();
  }

  showStatus(message, isError = false) {
    this.statusMessage.textContent = message;
    this.statusMessage.classList.toggle('error', isError);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new ExpressionTreeEditor();
});