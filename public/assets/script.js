import { Application, Controller } from 'https://unpkg.com/@hotwired/stimulus/dist/stimulus.js';

const application = Application.start();
application.debug = true;

class ScrollObserverController extends Controller {
  initialize() {
    if (typeof IntersectionObserver !== 'function') {
      this.observer = null;
      return;
    }

    this.observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const eventName = entry.isIntersecting ? 'enter' : 'leave';
        this.dispatch(eventName, { prefix: 'scroll' });
      });
    }, {
      root: null,
      threshold: 0,
      rootMargin: '-40% 0px -55% 0px',
    });
  }

  connect() {
    this.observer?.observe(this.element);
  }

  disconnect() {
    this.observer?.disconnect();
  }
}

class CopyController extends Controller {
  static targets = ['text', 'button'];

  connect() {
    this.resetTimer = null;
  }

  disconnect() {
    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
    }
  }

  async copy(event) {
    event?.preventDefault?.();
    if (!navigator.clipboard || !this.hasTextTarget || !this.hasButtonTarget) return;

    const text = this.textTarget.textContent?.trim();
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      this.showFeedback();
    } catch (error) {
      console.error('Unable to copy command', error);
    }
  }

  showFeedback() {
    this.buttonTarget.classList.add('copied');
    clearTimeout(this.resetTimer);
    this.resetTimer = window.setTimeout(() => {
      this.buttonTarget.classList.remove('copied');
      this.resetTimer = null;
    }, 1500);
  }
}

class NavigationController extends Controller {
  static targets = ['navButton', 'downLink'];

  connect() {
    this.currentButton = null;
  }

  to(event) {
    const candidate = this.resolveButton(event);
    if (!candidate) return;

    if (event?.type === 'scroll:enter') {
      this.setCurrentButton(candidate);
    }
    // clicks fall through and rely on scroll observer to update active state
  }

  resolveButton(event) {
    const number = event?.params?.number ??
      event?.currentTarget?.dataset?.navigationNumberParam ??
      event?.target?.dataset?.navigationNumberParam;
    if (number !== undefined) {
      return this.findButtonByNumber(number);
    }
    return null;
  }

  setCurrentButton(button) {
    if (!button) {
      this.updateDownLink(null);
      return;
    }

    if (button === this.currentButton) {
      this.updateDownLink(button);
      this.notifyStage(button);
      return;
    }

    this.toggleButton(this.currentButton, false);
    this.toggleButton(button, true);
    this.currentButton = button;
    this.updateDownLink(button);
    this.notifyStage(button);
  }

  notifyStage(button) {
    const scene = button?.dataset.stageScene;
    if (!scene) return;
    window.dispatchEvent(new CustomEvent('stage:change', { detail: { scene } }));
  }

  toggleButton(button, isActive) {
    if (!button) return;
    if (isActive) {
      button.setAttribute('aria-current', 'page');
    } else {
      button.removeAttribute('aria-current');
    }
  }

  findButtonByNumber(number) {
    if (number === undefined || number === null) return null;
    const lookup = Number(number);
    if (Number.isNaN(lookup)) return null;
    return this.navButtonTargets.find(
      (button) => Number(button.dataset.navigationNumberParam) === lookup,
    ) || null;
  }

  updateDownLink(currentButton) {
    if (!this.hasDownLinkTarget) return;
    if (!currentButton) {
      this.downLinkTarget.removeAttribute('href');
      this.downLinkTarget.setAttribute('aria-disabled', 'true');
      return;
    }

    const currentIndex = this.navButtonTargets.indexOf(currentButton);
    if (currentIndex === -1) return;
    const nextButton = this.navButtonTargets[currentIndex + 1] || null;
    if (nextButton) {
      this.downLinkTarget.setAttribute('href', nextButton.getAttribute('href') || '#');
      this.downLinkTarget.removeAttribute('aria-disabled');
    } else {
      this.downLinkTarget.removeAttribute('href');
      this.downLinkTarget.setAttribute('aria-disabled', 'true');
    }
  }
}

class StageController extends Controller {
  static targets = ['scene'];

  connect() {
    this.handleChange = (event) => this.show(event.detail?.scene);
    window.addEventListener('stage:change', this.handleChange);
    this.typingInterval = null;
    const initialScene = this.sceneTargets[0]?.dataset.sceneId;
    if (initialScene) {
      this.show(initialScene);
    }
  }

  disconnect() {
    window.removeEventListener('stage:change', this.handleChange);
    this.stopTyping();
  }

  show(sceneId) {
    if (!sceneId) return;
    this.stopTyping();

    let matched = false;
    this.sceneTargets.forEach((scene) => {
      const isActive = scene.dataset.sceneId === sceneId;
      scene.classList.toggle('stage-scene--active', isActive);
      if (isActive) {
        matched = true;
        if (sceneId === 'interact') {
          this.startTyping(scene);
        }
      }
    });
    if (!matched && this.sceneTargets.length) {
      const fallback = this.sceneTargets[0];
      fallback.classList.add('stage-scene--active');
    }
  }

  startTyping(scene) {
    const textEl = scene.querySelector('.stage-typed-text');
    if (!textEl) return;

    const fullText = '••••';
    let currentIndex = 0;

    const typeChar = () => {
      if (currentIndex <= fullText.length) {
        textEl.textContent = fullText.substring(0, currentIndex);
        currentIndex++;
      } else {
        // Pause then restart
        setTimeout(() => {
          currentIndex = 0;
          textEl.textContent = '';
        }, 1000);
      }
    };

    // Start typing after a short delay
    setTimeout(() => {
      typeChar();
      this.typingInterval = setInterval(typeChar, 150);
    }, 300);
  }

  stopTyping() {
    if (this.typingInterval) {
      clearInterval(this.typingInterval);
      this.typingInterval = null;
    }
  }
}

application.register('scroll-observer', ScrollObserverController);
application.register('copy', CopyController);
application.register('navigation', NavigationController);
application.register('stage', StageController);
