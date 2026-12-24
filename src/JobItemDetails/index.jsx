import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Cookies from "js-cookie";
import { MdLocationOn } from "react-icons/md";
import { BsBriefcaseFill } from "react-icons/bs";
import { FiExternalLink } from "react-icons/fi";
import Header from "../Header";
import "./index.css";

const API_URL = "https://jobby-rchj.onrender.com";

const JobItemDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [jobData, setJobData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const getJobData = useCallback(async () => {
    const token = Cookies.get("jwt_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setIsLoading(true);
    setHasError(false);

    try {
      const response = await fetch(`${API_URL}/jobs/${id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        Cookies.remove("jwt_token");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to fetch job details");
      }

      const data = await response.json();

      const updatedData = {
        id: data.id,
        title: data.title,
        rating: data.rating,
        location: data.location,
        employmentType: data.employment_type,
        packagePerAnnum: data.package_per_annum,
        companyLogoUrl: data.company_logo_url,
        companyWebsiteUrl: data.company_website_url || "",
        jobDescription: data.job_description,
        skills: data.skills || [],
        lifeAtCompany: data.life_at_company || null,
      };

      setJobData(updatedData);
    } catch (error) {
      console.error("Error fetching job details:", error);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    getJobData();
  }, [getJobData]);

  const renderLoadingView = () => (
    <div className="loader-container">
      <p>Loading...</p>
    </div>
  );

  const renderErrorView = () => (
    <div className="error-container">
      <p>Something went wrong. Please try again.</p>
      <div className="error-actions">
        <button type="button" className="retry-button" onClick={getJobData}>
          Retry
        </button>
        <Link to="/jobs" className="back-link">
          Back to Jobs
        </Link>
      </div>
    </div>
  );

  const renderJobDetailsView = () => {
    if (!jobData) return null;

    const {
      companyLogoUrl,
      companyWebsiteUrl,
      employmentType,
      jobDescription,
      location,
      packagePerAnnum,
      title,
      rating,
      skills,
      lifeAtCompany,
    } = jobData;

    return (
      <div className="job-details-content">
        <div className="job-card">
          <div className="logo-title-container">
            <img
              src={companyLogoUrl}
              alt={`${title} company logo`}
              className="company-logo"
            />
            <div className="title-rating-container">
              <h1 className="job-title">{title}</h1>
              <div className="rating-container">
                <span className="star-icon">★</span>
                <p className="rating-text">{rating}</p>
              </div>
            </div>
          </div>

          {/* Location and Salary */}
          <div className="location-package-container">
            <div className="location-type">
              <div className="icon-item">
                <MdLocationOn className="icon" />
                <p>{location}</p>
              </div>
              <div className="icon-item">
                <BsBriefcaseFill className="icon" />
                <p>{employmentType}</p>
              </div>
            </div>
            <p className="package-text">{packagePerAnnum}</p>
          </div>

          <hr className="separator" />

          {/* Description */}
          <div className="description-header">
            <h1 className="section-heading">Description</h1>
            {companyWebsiteUrl && (
              <a
                href={companyWebsiteUrl}
                target="_blank"
                rel="noreferrer"
                className="visit-link"
              >
                Visit <FiExternalLink className="link-icon" />
              </a>
            )}
          </div>
          <p className="description-text">{jobDescription}</p>

          {/* Skills (only shown if backend provides them) */}
          {skills.length > 0 && (
            <>
              <h1 className="section-heading">Skills</h1>
              <ul className="skills-list">
                {skills.map((skill) => (
                  <li key={skill.name} className="skill-item">
                    <img
                      src={skill.imageUrl}
                      alt={skill.name}
                      className="skill-image"
                    />
                    <p className="skill-name">{skill.name}</p>
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* Life at Company (only shown if backend provides it) */}
          {lifeAtCompany && (
            <>
              <h1 className="section-heading">Life at Company</h1>
              <div className="life-at-company-container">
                {lifeAtCompany.description && (
                  <p className="life-description">
                    {lifeAtCompany.description}
                  </p>
                )}
                {lifeAtCompany.imageUrl && (
                  <img
                    src={lifeAtCompany.imageUrl}
                    alt="life at company"
                    className="life-image"
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="job-item-details-container">
      <Header />
      {isLoading
        ? renderLoadingView()
        : hasError
        ? renderErrorView()
        : renderJobDetailsView()}
    </div>
  );
};

export default JobItemDetails;
