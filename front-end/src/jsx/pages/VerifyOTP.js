import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import swal from 'sweetalert';
import { verifyOtp, resendOtp, runLogoutTimer } from '../../services/AuthService';
import { loginConfirmedAction } from '../../store/actions/AuthActions';

const VerifyOTP = () => {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const email = location.state?.email || '';

  const onSubmit = async (e) => {
    e.preventDefault();

    if (otp.length !== 6) {
      setError('OTP must be 6 digits');
      return;
    }
    setError('');

    try {
      const response = await verifyOtp(email, otp);

      const authData = {
        token: response.data.token,
        user: response.data.data.user,
        expiresIn: 7 * 24 * 60 * 60,
      };

      dispatch(loginConfirmedAction(authData));
      runLogoutTimer(dispatch, authData.expiresIn * 1000, navigate);

      navigate('/login');
      swal('Success', 'Your account has been verified!', 'success');
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to verify OTP';
      swal('Error', message, 'error');
    }
  };

  const handleResendOtp = async () => {
    try {
      await resendOtp(email);
      swal('OTP Sent', `A new OTP has been sent to ${email}`, 'info');
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to resend OTP';
      swal('Error', message, 'error');
    }
  }

  return (
    <>
      <div className="otp-container">
        <div className="otp-box">
          <div className="otp-icon-container">
            <svg
              className="otp-icon"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          </div>
          <h2>OTP Verification</h2>
          <p>Please enter the 6-digit OTP sent to your email:</p>
          <form onSubmit={onSubmit} className="otp-form">
            <div className="otp-input-group">
              {Array.from({ length: 6 }).map((_, index) => (
                <input
                  key={index}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={otp[index] || ''}
                  onChange={(e) => {
                    const newOtp = otp.split('');
                    newOtp[index] = e.target.value.replace(/\D/g, '');
                    setOtp(newOtp.join(''));
                    if (e.target.value && index < 5) {
                      e.target.nextSibling?.focus();
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !e.target.value && index > 0) {
                      e.target.previousSibling?.focus();
                    }
                  }}
                  className={`otp-digit-input ${error ? 'input-error' : ''}`}
                  autoFocus={index === 0}
                  required
                />
              ))}
            </div>
            {error && <div className="error-message">{error}</div>}
            <button type="submit" className="btn-submit">
              Verify OTP
            </button>
          </form>
          <button className="btn-resend" onClick={handleResendOtp}>
            Didn't receive code? <span className="resend-text">Resend OTP</span>
          </button>
        </div>
      </div>

      <style>{`
  @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap');

  .otp-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    background-color: #e0f7fa;
    padding: 20px;
    font-family: 'Poppins', sans-serif;
  }

  .otp-box {
    background: #fff;
    border-radius: 20px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
    max-width: 450px;
    width: 100%;
    padding: 50px 40px;
    text-align: center;
  }

  .otp-icon-container {
    background-color: #e0f2f7;
    border-radius: 50%;
    width: 80px;
    height: 80px;
    display: flex;
    justify-content: center;
    align-items: center;
    margin: 0 auto 30px auto;
    box-shadow: 0 4px 15px rgba(0, 123, 255, 0.1);
  }

  .otp-icon {
    color: #007bff;
    width: 40px;
    height: 40px;
  }

  .otp-box h2 {
    margin-bottom: 15px;
    color: #2c3e50;
    font-weight: 700;
    font-size: 32px;
  }

  .otp-box p {
    margin-bottom: 40px;
    color: #7f8c8d;
    font-size: 17px;
    line-height: 1.6;
  }

  .otp-input-group {
    display: flex;
    justify-content: center; /* Centered horizontally */
    gap: 10px;
    margin-bottom: 25px;
  }

  .otp-digit-input {
    width: 60px;
    height: 60px;
    font-size: 28px;
    text-align: center;
    border: 2px solid #cad1d9;
    border-radius: 10px;
    transition: border-color 0.3s ease, box-shadow 0.3s ease;
    outline: none;
    box-sizing: border-box;
    color: #34495e;
    font-weight: 600;
  }

  .otp-digit-input:focus {
    border-color: #007bff;
    box-shadow: 0 0 0 4px rgba(0, 123, 255, 0.2);
  }

  .input-error {
    border-color: #e74c3c !important;
    box-shadow: 0 0 0 4px rgba(231, 76, 60, 0.1);
  }

  .error-message {
    color: #e74c3c;
    font-weight: 600;
    margin-top: -15px;
    margin-bottom: 25px;
    font-size: 15px;
    text-align: center;
  }

  .btn-submit,
  .btn-resend {
    width: 100%;
    padding: 16px 0;
    margin-top: 15px;
    border-radius: 10px;
    border: none;
    font-weight: 600;
    font-size: 19px;
    cursor: pointer;
    transition: all 0.3s ease;
    box-sizing: border-box;
    letter-spacing: 0.5px;
  }

  .btn-submit {
    background-color: #28a745;
    color: #fff;
    box-shadow: 0 5px 15px rgba(40, 167, 69, 0.3);
  }

  .btn-submit:hover {
    background-color: #218838;
    box-shadow: 0 7px 20px rgba(40, 167, 69, 0.4);
  }

  .btn-resend {
    background-color: transparent;
    color: #28a745;
    border: none;
    padding: 10px 0;
    font-size: 16px;
    margin-top: 25px;
  }

  .btn-resend:hover {
    text-decoration: underline;
    color: #218838;
  }

  .resend-text {
    font-weight: 700;
  }

  @media (max-width: 550px) {
    .otp-box {
      padding: 40px 25px;
      max-width: 380px;
    }

    .otp-box h2 {
      font-size: 28px;
    }

    .otp-box p {
      font-size: 15px;
    }

    .otp-digit-input {
      width: 50px;
      height: 50px;
      font-size: 24px;
    }

    .btn-submit,
    .btn-resend {
      font-size: 17px;
      padding: 14px 0;
    }
  }

  @media (max-width: 400px) {
    .otp-box {
      padding: 30px 15px;
      max-width: 300px;
    }

    .otp-box h2 {
      font-size: 24px;
    }

    .otp-box p {
      font-size: 14px;
    }

    .otp-input-group {
      gap: 5px;
    }

    .otp-digit-input {
      width: 40px;
      height: 40px;
      font-size: 20px;
    }

    .btn-submit,
    .btn-resend {
      font-size: 15px;
      padding: 12px 0;
    }
  }
`}</style>
    </>
  );
};

export default VerifyOTP;
