import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { BsSearch } from "react-icons/bs";
import Header from "../Header";
import UserProfile from "../UserProfile";
import EmploymentType from "../EmploymentType";
import SalaryFilter from "../SalaryFilters";
import JobItem from "../JobItem";
import "./index.css";

const API_URL = "https://jobby-rchj.onrender.com";

const Jobs = () => {
  const navigate = useNavigate();

  const [jobsList, setJobsList] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [salary, setSalary] = useState("");
  const [employmentType, setEmploymentType] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const token = Cookies.get("jwt_token");

  // Fetch jobs from backend API using selected filters
  const getJobs = useCallback(
    async (searchText = "") => {
      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      setIsLoading(true);
      setHasError(false);

      // URLSearchParams safely encodes spaces and special characters
      const params = new URLSearchParams();

      if (employmentType.length > 0) {
        params.append("employment_type", employmentType.join(","));
      }

      if (salary) {
        params.append("minimum_package", salary);
      }

      if (searchText.trim() !== "") {
        params.append("search", searchText.trim());
      }

      const url = `${API_URL}/jobs?${params.toString()}`;

      try {
        const response = await fetch(url, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        // If token is invalid or expired, logout and go back to Login
        if (response.status === 401) {
          Cookies.remove("jwt_token");
          navigate("/login", { replace: true });
          return;
        }

        if (!response.ok) {
          setHasError(true);
          return;
        }

        const data = await response.json();

        const updatedData = data.map((each) => ({
          id: each.id,
          title: each.title,
          location: each.location,
          employmentType: each.employment_type,
          packagePerAnnum: each.package_per_annum,
          rating: each.rating,
          companyLogoUrl: each.company_logo_url,
          jobDescription: each.job_description,
        }));

        setJobsList(updatedData);
      } catch (error) {
        console.error("Failed to fetch jobs:", error);
        setHasError(true);
      } finally {
        setIsLoading(false);
      }
    },
    [token, salary, employmentType, navigate]
  );

  // Re-fetch jobs whenever salary or employment type filter changes
  useEffect(() => {
    getJobs(searchInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getJobs]);

  // Search button click and Enter key
  const onClickSearch = () => getJobs(searchInput);

  const onKeyDownSearch = (event) => {
    if (event.key === "Enter") {
      getJobs(searchInput);
    }
  };

  // Filter handlers
  const filterBySalary = (value) => setSalary(value);

  const typeFilter = (value) => {
    setEmploymentType((prev) =>
      prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value]
    );
  };

  const renderJobsSection = () => {
    if (isLoading) {
      return <p className="loading">Loading...</p>;
    }

    if (hasError) {
      return (
        <div className="no-jobs-view">
          <h1>Something Went Wrong</h1>
          <p>We could not load jobs right now. Please try again.</p>
          <button
            type="button"
            className="retry-button"
            onClick={() => getJobs(searchInput)}
          >
            Retry
          </button>
        </div>
      );
    }

    if (jobsList.length === 0) {
      return (
        <div className="no-jobs-view">
          <img
            src="https://assets.ccbp.in/frontend/react-js/no-jobs-img.png"
            alt="no jobs"
          />
          <h1>No Jobs Found</h1>
          <p>We could not find any jobs. Try other filters.</p>
        </div>
      );
    }

    return (
      <ul className="jobs-list">
        {jobsList.map((each) => (
          <JobItem key={each.id} jobDetails={each} />
        ))}
      </ul>
    );
  };

  return (
    <div className="jobs-page-container">
      <Header />

      <div className="jobs-content">
        {/* SIDEBAR */}
        <aside className="sidebar">
          <UserProfile />

          <hr className="separator" />

          <EmploymentType
            selectedTypes={employmentType}
            typeFilter={typeFilter}
          />

          <hr className="separator" />

          <SalaryFilter filterBySalary={filterBySalary} salary={salary} />
        </aside>

        {/* MAIN SECTION */}
        <main className="jobs-list-section">
          {/* SEARCH */}
          <div className="search-container">
            <input
              type="search"
              className="search-input"
              placeholder="Search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={onKeyDownSearch}
            />

            <button
              type="button"
              className="search-button"
              onClick={onClickSearch}
              aria-label="search button"
            >
              <BsSearch className="search-icon" />
            </button>
          </div>

          {/* JOB LIST */}
          {renderJobsSection()}
        </main>
      </div>
    </div>
  );
};

export default Jobs;
