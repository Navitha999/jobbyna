import { Link } from "react-router-dom";
import "./index.css";

const JobItem = ({ jobDetails }) => {
  const {
    id,
    title,
    location,
    employmentType,
    packagePerAnnum,
    rating,
    companyLogoUrl,
    jobDescription,
  } = jobDetails;

  return (
    <li className="job-list-item">
      <Link to={`/jobs/${id}`} className="link-item">
        <div className="job-card">
          {/* Top Section */}
          <div className="job-header">
            <img
              src={companyLogoUrl}
              alt={`${title} company logo`}
              className="company-logo"
            />
            <div>
              <h3 className="job-title">{title}</h3>
              <p className="rating">⭐ {rating}</p>
            </div>
          </div>

          {/* Middle Section */}
          <div className="job-details">
            <p>📍 {location}</p>
            <p>💼 {employmentType}</p>
            <p className="package">{packagePerAnnum}</p>
          </div>

          <hr />

          {/* Bottom Section */}
          <p className="description">{jobDescription}</p>
        </div>
      </Link>
    </li>
  );
};

export default JobItem;
