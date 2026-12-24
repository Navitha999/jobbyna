import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import "./index.css";

const API_URL = "https://jobby-rchj.onrender.com";

const Login = () => {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // If user is already logged in, send them to Home page
  const token = Cookies.get("jwt_token");
  if (token) {
    return <Navigate to="/" replace />;
  }

  const onSubmitSuccess = (jwtToken) => {
    Cookies.set("jwt_token", jwtToken, { expires: 30 });
    navigate("/", { replace: true });
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!username.trim() || !password) {
      setErrorMsg("Please enter username and password");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = await response.json();

      if (response.ok) {
        onSubmitSuccess(data.jwt_token);
      } else {
        // Backend sends error text in "data.message"
        setErrorMsg(data.message || data.error_msg || "Invalid login details");
      }
    } catch {
      setErrorMsg("Could not connect to server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const registerForm = async () => {
    setErrorMsg("");
    setSuccessMsg("");

    if (!username.trim() || !password) {
      setErrorMsg("Please enter username and password");
      return;
    }

    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccessMsg(data.message || "Registered successfully! Please login.");
      } else {
        setErrorMsg(data.message || "Registration failed");
      }
    } catch {
      setErrorMsg("Could not connect to server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="loginBackGround">
      <form className="formBackGround" onSubmit={submitForm}>
        <img
          className="loginImage"
          src="https://assets.ccbp.in/frontend/react-js/logo-img.png"
          alt="website logo"
        />

        <label className="userText" htmlFor="username">
          USERNAME
        </label>
        <input
          id="username"
          className="loginInput"
          type="text"
          value={username}
          placeholder="Username"
          onChange={(e) => setUsername(e.target.value)}
        />

        <label className="userText" htmlFor="password">
          PASSWORD
        </label>
        <input
          id="password"
          className="loginInput"
          type="password"
          value={password}
          placeholder="Password"
          onChange={(e) => setPassword(e.target.value)}
        />

        <button className="loginBtn" type="submit" disabled={isLoading}>
          {isLoading ? "Please wait..." : "Login"}
        </button>

        <button
          className="registerBtn"
          type="button"
          onClick={registerForm}
          disabled={isLoading}
        >
          Register
        </button>

        {errorMsg && <p className="errorMsg">*{errorMsg}</p>}
        {successMsg && <p className="successMsg">{successMsg}</p>}
      </form>
    </div>
  );
};

export default Login;
