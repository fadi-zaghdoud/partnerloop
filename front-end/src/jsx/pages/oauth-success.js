import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { loginConfirmedAction } from '../../store/actions/AuthActions';
import { handleOAuthSuccess, runLogoutTimer } from '../../services/AuthService';

const OAuthSuccess = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [processed, setProcessed] = useState(false);

  useEffect(() => {
    if (processed) return; // Prevents double processing

    (async () => {
      try {
        console.log('OAuthSuccess: Processing OAuth response...');
        const authData = await handleOAuthSuccess();
        console.log('OAuthSuccess: Auth data received:', authData);
        dispatch(loginConfirmedAction(authData));
        
        // Set up logout timer like in regular login flow
        runLogoutTimer(dispatch, authData.expiresIn * 1000, navigate);
        
        setProcessed(true);
        console.log('OAuthSuccess: Redirecting to root for dashboard render');
        window.location.href = '/'; // Redirect to root to trigger Index render in App.js
      } catch (err) {
        console.error('OAuthSuccess: Error processing OAuth:', err);
        navigate('/login', { replace: true });
      }
    })();
  }, [dispatch, navigate, processed]);

  return <div>Logging you in...</div>;
};

export default OAuthSuccess;