import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../redux/authSlice';
import authService from '../services/authService';
import { resolveProfileImageUrl } from '../utils/imageUrl';
import toast from 'react-hot-toast';

const Sidebar = ({ isOpen, onClose }) => {
  const { user, isPlanExpired } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleRestrictedClick = (e, label) => {
    if (!isPlanExpired) {
      onClose?.();
      return;
    }
    e.preventDefault();
    toast.error(`Plan expired! Buy a plan to unlock ${label}.`);
    onClose?.();
    navigate('/plans');
  };

  const [failedAvatarUrl, setFailedAvatarUrl] = React.useState(null);
  const resolvedAvatarUrl = resolveProfileImageUrl(user?.profile_image || user?.image);
  const avatarUrl = resolvedAvatarUrl && resolvedAvatarUrl !== failedAvatarUrl ? resolvedAvatarUrl : null;

  const handleLogout = async (e) => {
    e.stopPropagation();
    try {
      await authService.logout();
    } catch {
      // ignore
    }
    dispatch(logoutUser());
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const getInitials = (name) => {
    if (!name) return 'BB';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <>
      {/* Mobile backdrop overlay */}
      <div
        className={`ov ${isOpen ? 'on' : ''}`}
        id="ov"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className={`side ${isOpen ? 'open' : ''}`} id="side">
        {/* Brand Header - Permanently Anchored Top */}
        <div className="brand shrink-0">
          <div className="logo shrink-0">B</div>
          <div className="min-w-0 flex-1 overflow-hidden">
            <b className="truncate block">BillBook</b>
            <small
              className="truncate block text-[#8b97b5] text-[11px] mt-0.5"
              title={user?.business_name || user?.shop_name || 'Smart Billing'}
            >
              {user?.business_name || user?.shop_name || 'Smart Billing'}
            </small>
          </div>
          <button
            className="sq text-[#94a3b8] hover:text-white transition-colors shrink-0"
            onClick={onClose}
            aria-label="Sidebar Navigation Toggle"
            title="Toggle Navigation"
          >
            <svg
              className="hidden lg:block w-4 h-4 text-[#8b97b5] group-hover:text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="3" ry="3"></rect>
              <line x1="9" y1="3" x2="9" y2="21"></line>
            </svg>
            <i className="bi bi-x-lg lg:hidden text-white text-xs font-bold"></i>
          </button>
        </div>

        {/* Scrollable Navigation Middle Section */}
        <div className="side-nav-content flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-0.5">
          {/* Navigation Menu */}
          <div className="lbl">SELL</div>
          <nav className="menu">
            <NavLink
              to="/"
              end
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={onClose}
            >
              <i className="bi bi-grid-1x2"></i>
              <span>Overview</span>
            </NavLink>

            <NavLink
              to="/sales"
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={(e) => handleRestrictedClick(e, 'Sales & Invoices')}
            >
              <i className="bi bi-receipt"></i>
              <span>Sales &amp; Invoices</span>
              {isPlanExpired ? (
                <i className="bi bi-lock-fill ml-auto text-[11px] text-amber-400"></i>
              ) : (
                <span className="bd am">POS</span>
              )}
            </NavLink>
          </nav>

          <div className="lbl mt-1.5">INVENTORY</div>
          <nav className="menu">
            <NavLink
              to="/products"
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={(e) => handleRestrictedClick(e, 'Products')}
            >
              <i className="bi bi-box-seam"></i>
              <span>Products</span>
              {isPlanExpired && <i className="bi bi-lock-fill ml-auto text-[11px] text-amber-400"></i>}
            </NavLink>

            <NavLink
              to="/categories"
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={(e) => handleRestrictedClick(e, 'Categories')}
            >
              <i className="bi bi-tags"></i>
              <span>Categories</span>
              {isPlanExpired && <i className="bi bi-lock-fill ml-auto text-[11px] text-amber-400"></i>}
            </NavLink>

            <NavLink
              to="/parties"
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={(e) => handleRestrictedClick(e, 'Customers / Parties')}
            >
              <i className="bi bi-people"></i>
              <span>Customers / Parties</span>
              {isPlanExpired && <i className="bi bi-lock-fill ml-auto text-[11px] text-amber-400"></i>}
            </NavLink>
          </nav>

          <div className="lbl mt-1.5">PREFERENCES</div>
          <nav className="menu">
            <NavLink
              to="/invoice-templates"
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={(e) => handleRestrictedClick(e, 'Invoice Templates')}
            >
              <i className="bi bi-palette"></i>
              <span>Invoice Templates</span>
              {isPlanExpired && <i className="bi bi-lock-fill ml-auto text-[11px] text-amber-400"></i>}
            </NavLink>

            <NavLink
              to="/whatsapp"
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={(e) => handleRestrictedClick(e, 'WhatsApp Connect')}
            >
              <i className="bi bi-whatsapp text-[#25D366]"></i>
              <span>WhatsApp Connect</span>
              {isPlanExpired && <i className="bi bi-lock-fill ml-auto text-[11px] text-amber-400"></i>}
            </NavLink>

            <NavLink
              to="/plans"
              className={({ isActive }) => (isActive ? 'on' : '')}
              onClick={onClose}
            >
              <i className="bi bi-gem text-amber-400"></i>
              <span>Subscription Plans</span>
              {isPlanExpired && (
                <span className="ml-auto px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-rose-500 text-white">
                  Expired
                </span>
              )}
            </NavLink>
          </nav>
        </div>

        {/* Bottom user info - Permanently Anchored Bottom */}
        <div className="sb shrink-0 pt-2 border-t border-[rgba(255,255,255,0.06)] mt-2">
          <div className="me">
            <Link
              to="/profile"
              onClick={onClose}
              className="flex items-center gap-2.5 flex-1 min-w-0 no-underline text-inherit"
              title="Manage Profile & Settings"
            >
              <div className="av shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={user?.name || 'User'}
                    onError={() => setFailedAvatarUrl(resolvedAvatarUrl)}
                  />
                ) : (
                  getInitials(user?.name)
                )}
              </div>
              <div className="min-w-0 flex-1 overflow-hidden">
                <b
                  className="truncate text-white block leading-tight text-[13.5px]"
                  title={user?.name || 'Administrator'}
                >
                  {user?.name || 'Administrator'}
                </b>
                <small
                  className="truncate block text-[#8b97b5] text-[11px] mt-0.5"
                  title={user?.business_name || 'Admin Account'}
                >
                  {user?.business_name || 'Admin Account'}
                </small>
              </div>
            </Link>

            <button
              onClick={handleLogout}
              className="p-1 rounded-lg text-[#8b97b5] hover:text-rose-400 hover:bg-[#16244a] transition-colors ml-0.5 shrink-0"
              title="Sign Out"
              aria-label="Logout"
            >
              <i className="bi bi-box-arrow-right text-sm"></i>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
