import React, { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import swal from "sweetalert";
import { connect, useDispatch } from 'react-redux';
import {
    loadingToggleAction,
    signupAction,
} from '../../store/actions/AuthActions';
// image
import logo from "../../images/logo-full.png";

// Import the react-google-recaptcha component
import ReCAPTCHA from "react-google-recaptcha";

function Register(props) {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState({
      username: '', email: '', firstName: '', lastName: '', password: '', recaptcha: ''
    });
    const dispatch = useDispatch();
    const navigate = useNavigate();

    // Refs and state for reCAPTCHA
    const recaptchaRef = useRef(null);
    const [recaptchaValue, setRecaptchaValue] = useState(null);

    function onSignUp(e) {
        e.preventDefault();

        let error = false;
        const errorObj = { username: '', email: '', firstName: '', lastName: '', password: '', recaptcha: '' };

        if (username === '') {
            errorObj.username = 'Username is Required';
            error = true;
            swal('Oops', errorObj.username, "error");
        }
        if (email === '') {
            errorObj.email = 'Email is Required';
            error = true;
            swal('Oops', errorObj.email, "error");
        }
        if (firstName === '') {
            errorObj.firstName = 'First Name is Required';
            error = true;
            swal('Oops', errorObj.firstName, "error");
        }
        if (lastName === '') {
            errorObj.lastName = 'Last Name is Required';
            error = true;
            swal('Oops', errorObj.lastName, "error");
        }
        if (password === '') {
            errorObj.password = 'Password is Required';
            error = true;
            swal('Oops', errorObj.password, "error");
        }

        if (!recaptchaValue) {
            errorObj.recaptcha = 'Please complete the reCAPTCHA.';
            swal('Oops', errorObj.recaptcha, "error");
            error = true;
        }

        setErrors(errorObj);

        if (error) return;

        dispatch(loadingToggleAction(true));

        // Pass recaptchaValue to signupAction (it handles navigation itself)
        dispatch(signupAction(email, password, firstName, lastName, username, navigate, recaptchaValue));

        // No need to reset reCAPTCHA here because navigation will happen if success
        // recaptchaRef.current.reset();
        // setRecaptchaValue(null);
    }

    // Handle reCAPTCHA change
    function onRecaptchaChange(value) {
        setRecaptchaValue(value);
        setErrors(prev => ({ ...prev, recaptcha: '' }));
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
                                            <Link to="/login">
                                                <img src={logo} alt="" style={{ width: '350px', height: 'auto' }} />
                                            </Link>
                                        </div>
                                        <h4 className="text-center mb-4 ">Sign up your account</h4>
                                        {props.errorMessage && (
                                            <div className='text-danger mb-2'>
                                                {props.errorMessage}
                                            </div>
                                        )}
                                        {/*
                                        No more success message here since navigation happens on success
                                        */}
                                        <form onSubmit={onSignUp}>
                                            {/* Username */}
                                            <div className="form-group mb-3">
                                                <label className="mb-1"><strong>Username</strong></label>
                                                <input
                                                    type="text"
                                                    className="form-control"
                                                    placeholder="username"
                                                    value={username}
                                                    onChange={(e) => setUsername(e.target.value)}
                                                />
                                                {errors.username && <div className="text-danger fs-12">{errors.username}</div>}
                                            </div>
                                            {/* First Name */}
                                            <div className="form-group mb-3">
                                                <label className="mb-1"><strong>First Name</strong></label>
                                                <input
                                                    type="text"
                                                    className="form-control"
                                                    placeholder="First Name"
                                                    value={firstName}
                                                    onChange={(e) => setFirstName(e.target.value)}
                                                />
                                                {errors.firstName && <div className="text-danger fs-12">{errors.firstName}</div>}
                                            </div>
                                            {/* Last Name */}
                                            <div className="form-group mb-3">
                                                <label className="mb-1"><strong>Last Name</strong></label>
                                                <input
                                                    type="text"
                                                    className="form-control"
                                                    placeholder="Last Name"
                                                    value={lastName}
                                                    onChange={(e) => setLastName(e.target.value)}
                                                />
                                                {errors.lastName && <div className="text-danger fs-12">{errors.lastName}</div>}
                                            </div>
                                            {/* Email */}
                                            <div className="form-group mb-3">
                                                <label className="mb-1"><strong>Email</strong></label>
                                                <input
                                                    type="email"
                                                    className="form-control"
                                                    placeholder="email"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                />
                                                {errors.email && <div className="text-danger fs-12">{errors.email}</div>}
                                            </div>
                                            {/* Password */}
                                            <div className="form-group mb-3">
                                                <label className="mb-1"><strong>Password</strong></label>
                                                <input
                                                    type="password"
                                                    className="form-control"
                                                    placeholder="password"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                />
                                                {errors.password && <div className="text-danger fs-12">{errors.password}</div>}
                                            </div>

                                            {/* RECAPTCHA */}
                                            <div className="form-group mb-3">
                                                <ReCAPTCHA
                                                    sitekey="6Lfla4IrAAAAADBIXL3MhfuXaTM27FoanD3_b8nQ"
                                                    onChange={onRecaptchaChange}
                                                    ref={recaptchaRef}
                                                />
                                                {errors.recaptcha && <div className="text-danger fs-12">{errors.recaptcha}</div>}
                                            </div>

                                            <div className="text-center mt-4">
                                                <button type="submit" className="btn btn-primary btn-block">
                                                    Sign me up
                                                </button>
                                            </div>
                                        </form>
                                        <div className="new-account mt-3">
                                            <p>
                                                Already have an account?{" "}
                                                <Link className="text-primary" to="/login">Sign in</Link>
                                            </p>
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
}

const mapStateToProps = (state) => ({
    errorMessage: state.auth.errorMessage,
    successMessage: state.auth.successMessage,
    showLoading: state.auth.showLoading,
});

export default connect(mapStateToProps)(Register);
