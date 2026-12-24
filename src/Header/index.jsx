import Cookies from "js-cookie";
import { Link, useNavigate } from "react-router-dom";
import "./index.css";

const Header = () => {
  const navigate = useNavigate();

  const logoutButton = () => {
    Cookies.remove("jwt_token");
    navigate("/login", { replace: true });
  };

  return (
    <div className="navbar">
      <Link to="/">
        <img
          className="headerLogo"
          src="https://assets.ccbp.in/frontend/react-js/logo-img.png"
          alt="website logo"
        />
      </Link>

      <div className="nav-items">
        <Link to="/" className="jobs-nav">
          <p>Home</p>
        </Link>
        <Link to="/jobs" className="jobs-nav">
          <p>Jobs</p>
        </Link>
      </div>

      <button type="button" className="logoutBtn" onClick={logoutButton}>
        Logout
      </button>
    </div>
  );
};

export default Header;
