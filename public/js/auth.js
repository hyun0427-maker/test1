// public/js/auth.js
'use strict';

/**
 * 공통 API 클라이언트
 */
class ApiClient {
  constructor(baseUrl = '') {
    this.baseUrl = baseUrl;
  }

  async post(path, body) {
    const response = await fetch(this.baseUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    return { ok: response.ok, status: response.status, data };
  }
}

/**
 * 인증 관련 API 래퍼
 */
class AuthApi extends ApiClient {
  async register(payload) {
    return this.post('/api/register', payload);
  }

  async login(payload) {
    return this.post('/api/login', payload);
  }
}

/**
 * 약관 팝업 창 관리
 */
class PrivacyToggleController {
  /**
   * @param {string} buttonId - 약관 확인 버튼 id
   * @param {string} termsUrl - 약관 페이지 URL (예: '/terms.html')
   */
  constructor(buttonId, termsUrl) {
    this.button = document.getElementById(buttonId);
    this.termsUrl = termsUrl;

    if (this.button) {
      this.init();
    }
  }

  init() {
    this.button.addEventListener('click', () => {
      // 새 작은 창 열기
      window.open(
        this.termsUrl,
        'termsWindow',
        'width=500,height=600,menubar=no,toolbar=no,location=no,status=no,scrollbars=yes'
      );
    });
  }
}

/**
 * 회원가입 폼 관리
 */
class RegisterFormController {
  constructor(formId, messageElementId, authApi) {
    this.form = document.getElementById(formId);
    this.messageEl = document.getElementById(messageElementId);
    this.authApi = authApi;

    if (this.form) {
      this.init();
    }
  }

  init() {
    this.form.addEventListener('submit', (e) => this.handleSubmit(e));
  }

  async handleSubmit(event) {
    event.preventDefault();

    const email = document.getElementById('email').value.trim();
    const fullName = document.getElementById('fullName').value.trim();
    const address = document.getElementById('address').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;
    const privacyAgreed = document.getElementById('privacyAgreed').checked;

    if (this.messageEl) {
      this.messageEl.textContent = '처리 중...';
    }

    try {
      const { data } = await this.authApi.register({
        email,
        fullName,
        address,
        phone,
        password,
        privacyAgreed
      });

      if (this.messageEl) {
        this.messageEl.textContent = data.message || '';
      }

      if (data.ok) {
        setTimeout(() => {
          window.location.href = '/login.html';
        }, 1000);
      }
    } catch (err) {
      console.error(err);
      if (this.messageEl) {
        this.messageEl.textContent = '네트워크 에러가 발생했습니다.';
      }
    }
  }
}

/**
 * 로그인 폼 관리
 */
class LoginFormController {
  constructor(formId, messageElementId, authApi) {
    this.form = document.getElementById(formId);
    this.messageEl = document.getElementById(messageElementId);
    this.authApi = authApi;

    if (this.form) {
      this.init();
    }
  }

  init() {
    this.form.addEventListener('submit', (e) => this.handleSubmit(e));
  }

  async handleSubmit(event) {
    event.preventDefault();

    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (this.messageEl) {
      this.messageEl.textContent = '처리 중...';
    }

    try {
      const { data } = await this.authApi.login({ email, password });

      if (this.messageEl) {
        this.messageEl.textContent = data.message || '';
      }

      if (data.ok && data.user) {
        const user = data.user;
        localStorage.setItem('user', JSON.stringify(user));

        if (user.role === 'staff') {
          window.location.href = '/staff.html';
        } else {
          window.location.href = '/customer.html';
        }
      }
    } catch (err) {
      console.error(err);
      if (this.messageEl) {
        this.messageEl.textContent = '네트워크 에러가 발생했습니다.';
      }
    }
  }
}

/**
 * 초기화 (브라우저 환경에서만)
 */
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  (function initAuth() {
    const authApi = new AuthApi('');

    new PrivacyToggleController('togglePrivacy', '/terms.html');
    new RegisterFormController('registerForm', 'registerMessage', authApi);
    new LoginFormController('loginForm', 'loginMessage', authApi);
  })();
}
