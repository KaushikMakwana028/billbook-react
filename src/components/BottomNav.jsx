import { NavLink, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';

const BottomNav = ({ onToggleSidebar }) => {
  const { isPlanExpired } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  const guardRestricted = (e, label) => {
    if (!isPlanExpired) return;
    e.preventDefault();
    toast.error(`Plan expired! Buy a plan to unlock ${label}.`);
    navigate('/plans');
  };

  return (
    <nav className="bnav" aria-label="Mobile Bottom Navigation">
      {/* 1. Overview */}
      <NavLink
        to="/"
        end
        className={({ isActive }) => `bnav-item ${isActive ? 'on' : ''}`}
      >
        <i className="bi bi-grid-1x2"></i>
        <span>Overview</span>
      </NavLink>

      {/* 2. Sales */}
      <NavLink
        to="/sales"
        onClick={(e) => guardRestricted(e, 'Sales')}
        className={({ isActive }) => `bnav-item ${isActive ? 'on' : ''}`}
      >
        <i className={`bi ${isPlanExpired ? 'bi-lock-fill text-amber-400' : 'bi-receipt'}`}></i>
        <span>Sales</span>
      </NavLink>

      {/* 3. Products */}
      <NavLink
        to="/products"
        onClick={(e) => guardRestricted(e, 'Products')}
        className={({ isActive }) => `bnav-item ${isActive ? 'on' : ''}`}
      >
        <i className={`bi ${isPlanExpired ? 'bi-lock-fill text-amber-400' : 'bi-box-seam'}`}></i>
        <span>Products</span>
      </NavLink>

      {/* 4. Parties / Plans */}
      {isPlanExpired ? (
        <NavLink
          to="/plans"
          className={({ isActive }) => `bnav-item ${isActive ? 'on' : ''}`}
        >
          <i className="bi bi-gem text-amber-400"></i>
          <span>Plans</span>
        </NavLink>
      ) : (
        <NavLink
          to="/parties"
          className={({ isActive }) => `bnav-item ${isActive ? 'on' : ''}`}
        >
          <i className="bi bi-people"></i>
          <span>Parties</span>
        </NavLink>
      )}

      {/* 5. More (Opens Sidebar Drawer) */}
      <button
        type="button"
        className="bnav-item relative"
        onClick={onToggleSidebar}
        aria-label="Open More Menu"
      >
        <i className="bi bi-grid-fill"></i>
        <span>More</span>
      </button>
    </nav>
  );
};

export default BottomNav;
