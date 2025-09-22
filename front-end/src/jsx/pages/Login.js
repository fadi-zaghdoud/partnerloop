import React, { useState } from 'react'
import { connect, useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom'
import { loadingToggleAction, loginAction } from '../../store/actions/AuthActions';

// image
import logo from "../../images/logo-full.png";
import loginbg from "../../images/pic1.png";

function Login(props) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('demo@example.com');
  let errorsObj = { email: '', password: '' };
  const [errors, setErrors] = useState(errorsObj);
  const [password, setPassword] = useState('123456');

  const dispatch = useDispatch();

  function onLogin(e) {
    e.preventDefault();
    let error = false;
    const errorObj = { ...errorsObj };
    if (email === '') {
      errorObj.email = 'Email is Required';
      error = true;
    }
    if (password === '') {
      errorObj.password = 'Password is Required';
      error = true;
    }
    setErrors(errorObj);
    if (error) {
      return;
    }
    dispatch(loadingToggleAction(true));
    dispatch(loginAction(email, password, navigate));
  }

  // Handler for Google login button click - redirects to backend OAuth route
  const handleGoogleLogin = () => {
    window.location.href = 'http://localhost:5000/api/v1/auth/google'; // Adjust backend URL if different
  }

  // Handler for GitHub login button click - redirects to backend OAuth route
  const handleGitHubLogin = () => {
    window.location.href = 'http://localhost:5000/api/v1/auth/github'; // Adjust backend URL if different
  }

  return (
    <div className="authincation d-flex flex-column flex-lg-row flex-column-fluid">
      <div className="login-aside text-center d-flex flex-column flex-row-auto">
        <div className="d-flex flex-column-auto flex-column pt-lg-40 pt-15">
          <div className="text-center mb-4 pt-5">
            <img src={logo} alt="" style={{width: "400px", height: "250px"}} />
          </div>
          <h3 className="mb-2">Welcome back!</h3>
          <p>Collaborative Project Management Platform <br />Connecting Teams & Driving Innovation</p>
        </div>
        <div className="aside-image" style={{ backgroundImage: "url(" + loginbg + ")" }}></div>
      </div>
      <div className="container flex-row-fluid d-flex flex-column justify-content-center position-relative overflow-hidden p-7 mx-auto">
        <div className="d-flex justify-content-center h-100 align-items-center">
          <div className="authincation-content style-2">
            <div className="row no-gutters">
              <div className="col-xl-12 tab-content">
                <div id="sign-in" className="auth-form form-validation">
                  {props.errorMessage && (
                    <div className='bg-red-300 text-red-900 border border-red-900 p-1 my-2'>
                      {props.errorMessage}
                    </div>
                  )}
                  {props.successMessage && (
                    <div className='bg-green-300 text-green-900 border border-green-900 p-1 my-2'>
                      {props.successMessage}
                    </div>
                  )}

                  <form onSubmit={onLogin} className="form-validate">
                    <h3 className="text-center mb-4 text-black">Sign in your account</h3>
                    <div className="form-group mb-3">
                      <label className="mb-1" htmlFor="val-email"><strong>Email</strong></label>
                      <div>
                        <input
                          type="email"
                          className="form-control"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Type Your Email Address"
                        />
                      </div>
                      {errors.email && <div className="text-danger fs-12">{errors.email}</div>}
                    </div>
                    <div className="form-group mb-3">
                      <label className="mb-1"><strong>Password</strong></label>
                      <input
                        type="password"
                        className="form-control"
                        value={password}
                        placeholder="Type Your Password"
                        onChange={(e) =>
                          setPassword(e.target.value)
                        }
                      />
                      {errors.password && <div className="text-danger fs-12">{errors.password}</div>}
                    </div>
                    <div className="form-row d-flex justify-content-between mt-4 mb-2">
                      <div className="form-group mb-3">
                        <div className="custom-control custom-checkbox ml-1">
                          <input type="checkbox" className="form-check-input" id="basic_checkbox_1" />
                          <label className="form-check-label" htmlFor="basic_checkbox_1">Remember my preference</label>
                        </div>
                      </div>
                    </div>
                    <div className="text-center form-group mb-3">
                      <button type="submit" className="btn btn-primary btn-block">
                        Sign In
                      </button>
                    </div>
                  </form>

                  {/* Google and GitHub Login Buttons below Sign In */}
                  <div className="text-center mt-3">
                    <button 
                      onClick={handleGoogleLogin} 
                      className="btn btn-danger btn-block"
                      style={{ maxWidth: '300px', margin: '0 auto', marginBottom: '10px' }}
                    >
                      <i className="fab fa-google mr-2"></i> Sign in with Google
                    </button>

                    <button
                      onClick={handleGitHubLogin}
                      className="btn btn-dark btn-block"
                      style={{ maxWidth: '300px', margin: '0 auto' }}
                    >
                      <i className="fab fa-github mr-2"></i> Sign in with GitHub
                    </button>
                  </div>

                  {/* Forgot Password Section Below Sign In */}
                  <div className="text-center mt-3">
                    <p>
                      You forgot your password? <Link to="/forgot-password" className="text-primary">Not a big deal.</Link>
                    </p>
                  </div>

                  <div className="new-account mt-3">
                    <p>Don't have an account? <Link className="text-primary" to="/page-register">Sign up</Link></p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const mapStateToProps = (state) => {
  return {
    errorMessage: state.auth.errorMessage,
    successMessage: state.auth.successMessage,
    showLoading: state.auth.showLoading,
  };
};

export default connect(mapStateToProps)(Login);
