import axios from 'axios';
import swal from "sweetalert";
import {
  loginConfirmedAction,
  Logout,
  LOGOUT_ACTION,
} from '../store/actions/AuthActions';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

// Create axios instance for public auth requests
const authAPI = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- AUTH ACTIONS ---

export function signUp(email, password, firstName, lastName, username, recaptchaValue) {
  const postData = {
    email,
    password,
    firstName,
    lastName,
    username,
    userType: 'EXTERNAL',
    'g-recaptcha-response': recaptchaValue  // <-- here, match backend expectation
  };
  return authAPI.post('/auth/signup', postData);
}



export function login(email, password) {
  const postData = { email, password };
  return authAPI.post('/auth/login', postData);
}

export function logout() {
  return authAPI.post('/auth/logout');
}

// --- RESET PASSWORD FLOW ---

// Request password reset (send email)
export async function requestResetPassword(email) {
  return authAPI.post('/auth/request-reset-password', { email });
}

// Reset password with token
export async function resetPassword(token, password, passwordConfirm) {
  return authAPI.post(`/auth/reset-password?token=${token}`, {
    password,
    passwordConfirm
  });
}

// --- ERROR FORMATTER ---

export function formatError(errorResponse) {
  const message = errorResponse?.response?.data?.message || errorResponse?.message || 'An error occurred';

  switch (message) {
    case 'Email already registered':
      swal("Oops", "Email already exists", "error");
      break;
    case 'Incorrect email or password':
      swal("Oops", "Invalid email or password", "error", { button: "Try Again!" });
      break;
    case 'Your account has been deactivated. Please contact support.':
      swal("Oops", "Account deactivated", "error", { button: "Contact Support" });
      break;
    case 'Username already taken':
      swal("Oops", "Username already taken", "error", { button: "Try Again!" });
      break;
    default:
      swal("Oops", message, "error", { button: "Try Again!" });
  }
}

// --- TOKEN STORAGE ---

export function saveTokenInLocalStorage(tokenDetails) {
  const expiresIn = 7 * 24 * 60 * 60; // 7 days
  tokenDetails.expireDate = new Date(new Date().getTime() + expiresIn * 1000);
  tokenDetails.expiresIn = expiresIn;
  localStorage.setItem('userDetails', JSON.stringify(tokenDetails));
}

export function runLogoutTimer(dispatch, timer, navigate) {
  setTimeout(() => {
    dispatch(Logout(navigate));
  }, timer);
}

/**
 * Improved checkAutoLogin:
 * Does NOT redirect to login if user is on /reset-password or /forgot-password routes,
 * allowing access to those pages without login.
 */
export function checkAutoLogin(dispatch, navigate) {
  const basename = '/';  // Your router basename
  let currentPath = window.location.pathname;

  // Remove the basename from the path if it starts with it
  if (currentPath.startsWith(basename)) {
    currentPath = currentPath.slice(basename.length);
  }

  // Allow access to reset and forgot password routes without redirecting to login
  const allowUnauthenticatedPaths = ['reset-password', 'forgot-password', 'oauth-success','pending-approval'];
  const isOnAllowedPath = allowUnauthenticatedPaths.some(path => currentPath.includes(path));

  const tokenDetailsString = localStorage.getItem('userDetails');

  if (!tokenDetailsString) {
    console.log('No token found, isOnAllowedPath:', isOnAllowedPath);
    if (!isOnAllowedPath) {
      console.log('Dispatching Logout - redirecting to login');
      dispatch(Logout(navigate));
    } else {
      console.log('On allowed path - not redirecting');
    }
    return;
  }

  const tokenDetails = JSON.parse(tokenDetailsString);
  const expireDate = new Date(tokenDetails.expireDate);
  const todaysDate = new Date();

  if (todaysDate > expireDate) {
    // Token expired - clear it but don't redirect if on allowed path
    localStorage.removeItem('userDetails');
    if (!isOnAllowedPath) {
      dispatch(Logout(navigate));
    } else {
      // Just dispatch logout action without navigation
      dispatch({ type: LOGOUT_ACTION });
    }
    return;
  }

  // Only auto-login if not on reset-password paths
  if (!isOnAllowedPath) {
    dispatch(loginConfirmedAction(tokenDetails));
    const timer = expireDate.getTime() - todaysDate.getTime();
    runLogoutTimer(dispatch, timer, navigate);
  }
}


// --- CURRENT USER ---

export function getCurrentUser() {
  const tokenDetailsString = localStorage.getItem('userDetails');
  if (!tokenDetailsString) {
    return null;
  }

  const tokenDetails = JSON.parse(tokenDetailsString);
  return axios.get(`${API_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${tokenDetails.token}`
    }
  });
}

// --- UPDATE PASSWORD ---

export function updatePassword(passwordCurrent, password, passwordConfirm) {
  const tokenDetailsString = localStorage.getItem('userDetails');
  if (!tokenDetailsString) {
    throw new Error('No authentication token found');
  }

  const tokenDetails = JSON.parse(tokenDetailsString);
  return axios.patch(`${API_URL}/auth/updateMyPassword`, {
    passwordCurrent,
    password,
    passwordConfirm
  }, {
    headers: {
      Authorization: `Bearer ${tokenDetails.token}`
    }
  });
}

// --- UPDATE PROFILE ---

export function updateProfile(profileData) {
  const tokenDetailsString = localStorage.getItem('userDetails');
  if (!tokenDetailsString) {
    throw new Error('No authentication token found');
  }

  const tokenDetails = JSON.parse(tokenDetailsString);
  return axios.patch(`${API_URL}/users/updateMe`, profileData, {
    headers: {
      Authorization: `Bearer ${tokenDetails.token}`
    }
  });
}
// Call this in your component that handles /oauth-success route
export async function handleOAuthSuccess() {
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');
  console.log('handleOAuthSuccess: token from URL:', token);

  if (!token) {
    throw new Error('No token found in OAuth redirect');
  }

  const expiresIn = 7 * 24 * 60 * 60; // 7 days in seconds
  const expireDate = new Date(new Date().getTime() + expiresIn * 1000);
  let user = null;

  // Save token first so we can use it to fetch user info
  const tempAuthData = { token, user: null, expiresIn, expireDate };
  localStorage.setItem('userDetails', JSON.stringify(tempAuthData));

  // Fetch user info from backend
  try {
    const response = await axios.get(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    user = response.data.data.user;
  } catch (err) {
    console.error('handleOAuthSuccess: Failed to fetch user info', err);
    // Optionally handle error (logout, show message, etc.)
  }

  const authData = { token, user, expiresIn, expireDate };
  localStorage.setItem('userDetails', JSON.stringify(authData));
  console.log('handleOAuthSuccess: authData saved in localStorage', authData);

  return authData;
}
export function verifyOtp(email, otp) {
  return authAPI.post('/auth/verify-otp', { email, otp });
}

export function resendOtp(email) {
  return authAPI.post('/auth/resend-otp', { email });
}




