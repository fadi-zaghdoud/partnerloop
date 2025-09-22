import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { resetPassword, formatError } from '../../services/AuthService';
import swal from 'sweetalert';
import logo from '../../images/logo-full.png'; // Adjust path if needed

const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const token = queryParams.get('token');

  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== passwordConfirm) {
      swal("Oops", "Passwords do not match", "error");
      return;
    }
    try {
      await resetPassword(token, password, passwordConfirm);
      swal("Success", "Password reset successful! Please login.", "success");
      navigate('/login');
    } catch (error) {
      formatError(error);
    }
  };

  if (!token) {
    return <div>Invalid or missing token.</div>;
  }

  return (
    <div className="authincation h-100 p-meddle">
      <div className="container h-100">
        <div className="row justify-content-center h-100 align-items-center">
          <div className="col-md-6">
            <div className="authincation-content">
              <div className="row no-gutters">
                <div className="col-xl-12">
                  <div className="auth-form">
                    <div className="text-center mb-3">
                      <Link to="/dashboard">
                        <img src={logo} alt="logo" />
                      </Link>
                    </div>
                    <h4 className="text-center mb-4">Reset Password</h4>
                    <form onSubmit={handleSubmit}>
                      <div className="form-group">
                        <label>
                          <strong>New Password</strong>
                        </label>
                        <input 
                          type="password" 
                          className="form-control"
                          placeholder="Enter new password" 
                          value={password} 
                          onChange={e => setPassword(e.target.value)} 
                          required 
                        />
                      </div>
                      <div className="form-group">
                        <label>
                          <strong>Confirm Password</strong>
                        </label>
                        <input 
                          type="password" 
                          className="form-control"
                          placeholder="Confirm new password" 
                          value={passwordConfirm} 
                          onChange={e => setPasswordConfirm(e.target.value)} 
                          required 
                        />
                      </div>
                      <div className="text-center">
                        <button type="submit" className="btn btn-primary btn-block">
                          Reset Password
                        </button>
                      </div>
                    </form>
                    <div className="text-center mt-3">
                      <Link to="/login" className="text-primary">Back to Login</Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>  
    </div>
  );
};

export default ResetPassword;
