import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppRoutes from './routes/AppRoutes';
import { setPlanExpiredHandler } from './api/axiosInstance';
import { setPlanExpiredLock } from './redux/authSlice';

const App = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const lastAlertAtRef = useRef(0);
  const pathRef = useRef(location.pathname);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    setPlanExpiredHandler((subscription, message) => {
      dispatch(setPlanExpiredLock({ expired: true, subscription }));

      const now = Date.now();
      if (now - lastAlertAtRef.current > 4000) {
        lastAlertAtRef.current = now;
        toast.error(message || 'Your plan has expired. Please upgrade to continue.');
      }

      if (pathRef.current !== '/' && pathRef.current !== '/plans') {
        navigate('/plans', { replace: true });
      }
    });

    return () => setPlanExpiredHandler(null);
  }, [dispatch, navigate]);

  return <AppRoutes />;
};

export default App;
