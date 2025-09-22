import { lazy, Suspense, useEffect } from 'react';

/// Components
import Index from "./jsx";
import { connect, useDispatch } from 'react-redux';
import { Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';

// action
import { checkAutoLogin } from './services/AuthService';
import { isAuthenticated } from './store/selectors/AuthSelectors';
import PendingApproval from './jsx/pages/PendingApproval';


import "bootstrap-select/dist/css/bootstrap-select.min.css";
import "./css/style.css";
import "./css/notifications.css";
import "./css/message-highlight.css"; // For highlighting messages from notifications
import OAuthSuccess from './jsx/pages/oauth-success'  // removed the stray semicolon here

const ResetPassword = lazy(() => import('./jsx/pages/ResetPassword'));
const SignUp = lazy(() => import('./jsx/pages/Registration'));
const VerifyOTP = lazy(() => import('./jsx/pages/VerifyOTP'));
const ForgotPassword = lazy(() => import('./jsx/pages/ForgotPassword'));
const Login = lazy(() => {
  return new Promise(resolve => {
    setTimeout(() => resolve(import('./jsx/pages/Login')), 500);
  });
});

function withRouter(Component) {
  function ComponentWithRouterProp(props) {
    let location = useLocation();
    let navigate = useNavigate();
    let params = useParams();

    return (
      <Component
        {...props}
        router={{ location, navigate, params }}
      />
    );
  }

  return ComponentWithRouterProp;
}

function App(props) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    checkAutoLogin(dispatch, navigate);
  }, []);
  console.log('isAuthenticated:', props.isAuthenticated, 'current path:', location.pathname);

  // On détecte si on est sur la route reset-password ou forgot-password
  const isLoginRoute = location.pathname === '/login';
  const isResetPasswordRoute = location.pathname.includes('reset-password');
  const isForgotPasswordRoute = location.pathname.includes('forgot-password');
  const isPendingApprovalRoute = location.pathname === '/pending-approval';
  const isVerifyOtpRoute = location.pathname === '/verify-otp';

  // Update this line to include the OAuth success route and the new OTP route
  const isUnauthenticatedRoute = isResetPasswordRoute 
    || isForgotPasswordRoute  
    || isLoginRoute 
    || isPendingApprovalRoute
    || isVerifyOtpRoute;

  let routeblog = (
    <Routes>
      <Route path='/login' element={<Login />} />
      <Route path='/page-register' element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/oauth-success" element={<OAuthSuccess />} />
      <Route path="/pending-approval" element={<PendingApproval />} />
      <Route path="/verify-otp" element={<VerifyOTP />} />
    </Routes>
  );

  // Show authenticated content only if user is authenticated AND not on unauthenticated routes
  if (props.isAuthenticated && !isUnauthenticatedRoute) {
    return (
      <>
        <Suspense fallback={
          <div id="preloader">
            <div className="sk-three-bounce">
              <div className="sk-child sk-bounce1"></div>
              <div className="sk-child sk-bounce2"></div>
              <div className="sk-child sk-bounce3"></div>
            </div>
          </div>
        }>
          <Routes>
            <Route path="/*" element={<Index />} />
          </Routes>
        </Suspense>
      </>
    );
  } else {
    return (
      <div className="vh-100">
        <Suspense fallback={
          <div id="preloader">
            <div className="sk-three-bounce">
              <div className="sk-child sk-bounce1"></div>
              <div className="sk-child sk-bounce2"></div>
              <div className="sk-child sk-bounce3"></div>
            </div>
          </div>
        }>
          {routeblog}
        </Suspense>
      </div>
    );
  }
}

const mapStateToProps = (state) => {
  return {
    isAuthenticated: isAuthenticated(state),
  };
};

//export default connect((mapStateToProps)(App)); 
export default withRouter(connect(mapStateToProps)(App));
