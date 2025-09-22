import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const PendingApproval = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const query = new URLSearchParams(location.search);
  const status = query.get('status') || 'pending';

  let message = 'Your account is pending approval.';
  if (status === 'rejected') {
    message = 'Your account has been rejected. Please contact support for more information.';
  }

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.iconContainer}>
          <span style={styles.icon}>✖️</span>
        </div>
        <h2 style={styles.title}>Oops</h2>
        <p style={styles.message}>{message}</p>
        <button style={styles.button} onClick={() => navigate('/login')}>
          Try Again!
        </button>
      </div>
    </div>
  );
};

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  modal: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    padding: '2rem',
    textAlign: 'center',
    width: '400px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
  },
  iconContainer: {
    fontSize: '3rem',
    marginBottom: '1rem',
    color: '#ff4d4f', // Red color for error
  },
  icon: {
    fontSize: '4rem',
  },
  title: {
    margin: '0',
    marginBottom: '0.5rem',
    fontWeight: '600',
  },
  message: {
    marginBottom: '1.5rem',
  },
  button: {
    backgroundColor: '#4dc0ef',
    border: 'none',
    padding: '0.5rem 1.5rem',
    color: '#fff',
    fontWeight: '600',
    borderRadius: '4px',
    cursor: 'pointer',
  },
};

export default PendingApproval;
