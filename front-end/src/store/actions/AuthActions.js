import {
    formatError,
    login,
    runLogoutTimer,
    saveTokenInLocalStorage,
    signUp,
    updateProfile as updateProfileAPI,
    getCurrentUser,
} from '../../services/AuthService';
import swal from "sweetalert";

export const SIGNUP_CONFIRMED_ACTION = '[signup action] confirmed signup';
export const SIGNUP_FAILED_ACTION = '[signup action] failed signup';
export const LOGIN_CONFIRMED_ACTION = '[login action] confirmed login';
export const LOGIN_FAILED_ACTION = '[login action] failed login';
export const LOADING_TOGGLE_ACTION = '[Loading action] toggle loading';
export const LOGOUT_ACTION = '[Logout action] logout action';
export const UPDATE_PROFILE_SUCCESS = '[profile action] update profile success';

export function signupAction(email, password, firstName, lastName, username, navigate, recaptchaValue) {
    return (dispatch) => {
        signUp(email, password, firstName, lastName, username, recaptchaValue)
        .then((response) => {
            // If backend says OTP is required, redirect to OTP page
            if (
                response.data.message &&
                response.data.message.toLowerCase().includes('verification code')
            ) {
                navigate('/verify-otp', { state: { email } });
                return;
            }
            // Otherwise, proceed as before (for admin/internal users)
            const authData = {
                token: response.data.token,
                user: response.data.data.user,
                expiresIn: 7 * 24 * 60 * 60 // 7 days in seconds
            };
            saveTokenInLocalStorage(authData);
            runLogoutTimer(
                dispatch,
                authData.expiresIn * 1000,
                navigate
            );
            dispatch(confirmedSignupAction(authData));
            navigate('/dashboard');
        })
        .catch((error) => {
            const msg = error.response?.data?.message || error.message;
            formatError(error);
            dispatch(signupFailedAction(msg));
        });
    };
}

// Logout action clears localStorage and redirects to login
export function Logout(navigate) {
  localStorage.removeItem('userDetails');
  navigate('/login');

  return {
    type: LOGOUT_ACTION,
  };
}

// Login action with OTP verification error handling and loading state
export function loginAction(email, password, navigate) {
  return (dispatch) => {
    dispatch(loadingToggleAction(true)); // Start loading
    
    login(email, password)
      .then((response) => {
        dispatch(loadingToggleAction(false)); // Stop loading
        
        const authData = {
          token: response.data.token,
          user: response.data.data.user,
          expiresIn: 7 * 24 * 60 * 60, // 7 days in seconds
        };
        
        saveTokenInLocalStorage(authData);
        runLogoutTimer(dispatch, authData.expiresIn * 1000, navigate);
        dispatch(loginConfirmedAction(authData));
        navigate('/dashboard');
      })
      .catch((error) => {
        dispatch(loadingToggleAction(false)); // Stop loading on error
        
        // Special case: If OTP not verified, redirect to OTP verification page
        if (error.response?.data?.message === 'Your OTP verification is not validated yet.') {
          swal("OTP Verification Required", "Please verify your OTP sent to your email.", "info")
            .then(() => {
              navigate('/verify-otp', { state: { email } });
            });
          return;
        }

        formatError(error);
        dispatch(loginFailedAction(error.message));
      });
  };
}

// Action creators for success/failure/loading states
export function loginFailedAction(data) {
  return {
    type: LOGIN_FAILED_ACTION,
    payload: data,
  };
}

export function loginConfirmedAction(data) {
  return {
    type: LOGIN_CONFIRMED_ACTION,
    payload: data,
  };
}

export function confirmedSignupAction(payload) {
  return {
    type: SIGNUP_CONFIRMED_ACTION,
    payload,
  };
}

export function signupFailedAction(message) {
  return {
    type: SIGNUP_FAILED_ACTION,
    payload: message,
  };
}

export function loadingToggleAction(status) {
  return {
    type: LOADING_TOGGLE_ACTION,
    payload: status,
  };
}

export function updateProfileSuccess(user) {
    return {
        type: UPDATE_PROFILE_SUCCESS,
        payload: user,
    };
}

export function updateProfileAction(profileData) {
    return (dispatch) => {
        return updateProfileAPI(profileData)
            .then((response) => {
                // Update Redux store
                dispatch(updateProfileSuccess(response.data.data.user));
                // Update localStorage
                const tokenDetailsString = localStorage.getItem('userDetails');
                if (tokenDetailsString) {
                    const tokenDetails = JSON.parse(tokenDetailsString);
                    tokenDetails.user = response.data.data.user;
                    localStorage.setItem('userDetails', JSON.stringify(tokenDetails));
                }
            })
            .catch((error) => {
                // Optionally handle error
                throw error;
            });
    };
}

export function fetchCurrentUserAction() {
    return (dispatch) => {
        return getCurrentUser().then((response) => {
            // Use the loginConfirmedAction to update the user in the store
            const tokenDetailsString = localStorage.getItem('userDetails');
            const token = tokenDetailsString ? JSON.parse(tokenDetailsString).token : '';
            dispatch(loginConfirmedAction({
                ...response.data.data,
                token,
                expiresIn: 7 * 24 * 60 * 60
            }));
        });
    };
}
